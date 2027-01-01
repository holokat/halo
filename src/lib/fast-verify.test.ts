import assert from 'node:assert/strict'
import test from 'node:test'
import { Event, finalizeEvent, generateSecretKey, verifyEvent as verifyInJs } from 'nostr-tools'
import { loadFastVerify, verifyEvent } from './fast-verify'

const fresh = (event: Event): Event => JSON.parse(JSON.stringify(event))
const sign = (content: string) =>
  fresh(
    finalizeEvent(
      { kind: 1, created_at: 1_800_000_000, tags: [['t', 'halo']], content },
      generateSecretKey()
    )
  )
/** The standard check throws on some malformed notes, which a relay connection treats as invalid. */
const standard = (event: Event) => {
  try {
    return verifyInJs(event)
  } catch {
    return false
  }
}
const flip = (hex: string) => (hex[0] === 'a' ? 'b' : 'a') + hex.slice(1)

test('the fast check agrees with the standard one on good, altered and broken notes', async () => {
  await loadFastVerify()
  const note = sign('Hello "there"\n\t\\ 👋🏽 \u2028 \u0001 and 日本語')
  const other = sign('someone else')
  const cases: [string, Event, boolean][] = [
    ['valid', note, true],
    ['empty', sign(''), true],
    ['long', sign('long '.repeat(20_000)), true],
    ['changed words', { ...note, content: note.content + '!' }, false],
    ['changed tags', { ...note, tags: [['t', 'other']] }, false],
    ['changed time', { ...note, created_at: note.created_at + 1 }, false],
    ['changed kind', { ...note, kind: 7 }, false],
    ['changed id', { ...note, id: flip(note.id) }, false],
    ['changed signature', { ...note, sig: flip(note.sig) }, false],
    ['signature from another note', { ...note, sig: other.sig }, false],
    ['another author', { ...note, pubkey: other.pubkey }, false],
    ['short signature', { ...note, sig: note.sig.slice(0, 20) }, false],
    ['short id', { ...note, id: note.id.slice(0, 20) }, false],
    ['long id', { ...note, id: note.id + '00' }, false],
    ['capital letters in id', { ...note, id: note.id.toUpperCase() }, false],
    ['short author', { ...note, pubkey: note.pubkey.slice(0, 62) }, false],
    ['missing signature', { ...note, sig: undefined as unknown as string }, false],
    ['content that is not text', { ...note, content: 5 as unknown as string }, false],
    ['tags that are not text', { ...note, tags: [[1]] as unknown as string[][] }, false],
    ['broken characters', sign('a\ud800b'), true],
    ['no signature', { ...note, sig: '' }, false],
    ['valid after failures', fresh(note), true]
  ]
  for (const [name, event, expected] of cases) {
    assert.equal(verifyEvent(fresh(event)), expected, name)
    assert.equal(standard(fresh(event)), expected, `${name} (standard)`)
  }
})

test('an altered copy of a note that already passed is still refused', async () => {
  await loadFastVerify()
  const note = sign('the original')
  assert.equal(verifyEvent(fresh(note)), true)
  assert.equal(verifyEvent(fresh(note)), true)
  assert.equal(verifyEvent(fresh({ ...note, content: 'not the original' })), false)
  assert.equal(verifyEvent(fresh({ ...note, tags: [['t', 'fake']] })), false)
  assert.equal(verifyEvent(fresh({ ...note, sig: flip(note.sig) })), false)
  assert.equal(verifyEvent(fresh({ ...note, created_at: note.created_at + 1 })), false)
})
