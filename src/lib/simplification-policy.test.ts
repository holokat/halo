import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const projectRoot = process.cwd()

function readProjectFile(filePath: string) {
  return readFileSync(path.join(projectRoot, filePath), 'utf8')
}

test('default reading surfaces omit expert-only feed and relay controls', () => {
  const defaultSurfaceSources = [
    readProjectFile('src/components/SearchBar/index.tsx'),
    readProjectFile('src/pages/secondary/NoteListPage/index.tsx'),
    readProjectFile('src/components/NoteStats/index.tsx')
  ].join('\n')

  assert.doesNotMatch(defaultSurfaceSources, /Save feed/)
  assert.doesNotMatch(defaultSurfaceSources, /SeenOnButton/)
})

test('the shell is words in a header, with no sidebar or floating navigation bar', () => {
  const shellSource = readProjectFile('src/page-manager/layout.tsx')

  assert.doesNotMatch(shellSource, /<Sidebar \/>|<aside|BottomNavigationBar/)
  assert.equal(
    existsSync(path.join(projectRoot, 'src/components/BottomNavigationBar/index.tsx')),
    false
  )
})

test('the quiet style stays flat: no gradients, shadows or frosted glass', () => {
  const quietSource = readProjectFile('src/styles/quiet.css')

  assert.doesNotMatch(quietSource, /(linear|radial|conic)-gradient/)
  assert.doesNotMatch(quietSource, /box-shadow:(?!\s*none)/)
  assert.doesNotMatch(quietSource, /backdrop-filter/)
  assert.doesNotMatch(quietSource, /text-transform:\s*uppercase/)
})

test('dark is the default look', () => {
  assert.match(readProjectFile('src/services/local-storage.service.ts'), /'dark'/)
})

test('photos open in Cinema with every photo of the note', () => {
  const imageSource = readProjectFile('src/components/ImageWithLightbox/index.tsx')

  assert.match(imageSource, /data-photo/)
  assert.match(imageSource, /data-photos/)
  assert.doesNotMatch(imageSource, /yet-another-react-lightbox/)
})

test('invite links wait for account restoration before choosing an onboarding flow', () => {
  const inviteHandlerSource = readProjectFile('src/components/InviteHandler/index.tsx')

  assert.match(inviteHandlerSource, /const isInitialized = nostr\?\.isInitialized \?\? false/)
  assert.match(inviteHandlerSource, /if \(!isInitialized \|\| hasProcessedInvite\.current\) return/)
})

test('widget runtime is removed while News relay preferences migrate safely', () => {
  const constantsSource = readProjectFile('src/constants.ts')
  const storageSource = readProjectFile('src/services/local-storage.service.ts')
  const routesSource = readProjectFile('src/routes.tsx')

  assert.match(constantsSource, /NEWS_FEED_RELAYS: 'newsFeedRelays'/)
  assert.doesNotMatch(constantsSource, /NEWS_WIDGET_RELAYS|ENABLED_WIDGETS|WIDGET_HEIGHTS/)
  assert.match(storageSource, /LEGACY_NEWS_RELAYS_STORAGE_KEY/)
  assert.match(storageSource, /this\.setJson\(StorageKey\.NEWS_FEED_RELAYS/)
  assert.match(storageSource, /removeStorageItem\(LEGACY_NEWS_RELAYS_STORAGE_KEY\)/)
  assert.match(routesSource, /path: '\/settings\/widgets'.*group="advanced"/)

  for (const removedSource of [
    'src/components/Donation/index.tsx',
    'src/components/IconPicker/index.tsx',
    'src/components/IconPickerDialog/index.tsx',
    'src/components/TrendingNotes/CompactTrendingNotes.tsx'
  ]) {
    assert.equal(
      existsSync(path.join(projectRoot, removedSource)),
      false,
      `${removedSource} remains`
    )
  }
})
