import assert from 'node:assert/strict'
import test from 'node:test'
import { finalizeEvent, generateSecretKey, nip19 } from 'nostr-tools'
import { haloHue } from '../../src/lib/halo-color'
import { publicImageUrl } from './assets'
import { renderNoteCard } from './card'
import { noteMetadata } from './index'
import {
  createNotePageMetadata,
  isFastNoteNavigation,
  noteMetadataCacheKey,
  resolveNotePageMetadata
} from './metadata'
import { createNoteCard, escapeHtml, parseNoteReference, truncateText } from './note'
import { previewRelays, queryRelay } from './relay'

// Isolated test fixtures, never published or served by the application.
const secret = generateSecretKey()
const note = finalizeEvent(
  { kind: 1, created_at: 1700000000, tags: [], content: 'Test fixture only' },
  secret
)

test('decodes public note links and rejects private and malformed pointers', () => {
  assert.equal(parseNoteReference(note.id)?.key, note.id)
  assert.equal(parseNoteReference(nip19.noteEncode(note.id))?.key, note.id)
  assert.equal(
    parseNoteReference(nip19.neventEncode({ id: note.id, relays: ['wss://nos.lol'] }))?.key,
    note.id
  )
  const publicAddress = nip19.naddrEncode({ kind: 30023, pubkey: note.pubkey, identifier: 'test' })
  assert.equal(parseNoteReference(publicAddress)?.filter['#d']?.[0], 'test')
  assert.equal(
    parseNoteReference(nip19.naddrEncode({ kind: 1059, pubkey: note.pubkey, identifier: '' })),
    null
  )
  assert.equal(parseNoteReference(nip19.nsecEncode(secret)), null)
  assert.equal(parseNoteReference('invalid'), null)
  assert.equal(parseNoteReference('a'.repeat(1700)), null)
})

test('truncation preserves Unicode and adds an ellipsis only when needed', () => {
  assert.deepEqual(truncateText('hello', 5), { text: 'hello', truncated: false })
  assert.deepEqual(truncateText('😀😀😀😀', 3), { text: '😀😀…', truncated: true })
  const card = createNoteCard({ ...note, content: 'A long test fixture. '.repeat(100) })
  assert.ok(card.truncated)
  assert.ok(Array.from(card.text).length <= 440)
  assert.ok(card.text.endsWith('…'))
})

test('detects media URLs, MIME tags, mixed notes, and audio/video event kinds', () => {
  const card = createNoteCard({
    ...note,
    content: 'Caption https://example.com/a.mp4?x=1 https://example.com/a.mp3',
    tags: [['imeta', 'url https://example.com/opaque', 'm image/jpeg']]
  })
  assert.deepEqual(new Set(card.media), new Set(['Video', 'Audio', 'Image']))
  assert.equal(card.text, 'Caption')
  assert.deepEqual(createNoteCard({ ...note, kind: 22, content: '' }).media, ['Video'])
  assert.equal(createNoteCard({ ...note, kind: 1222, content: '' }).text, 'Audio note')
})

test('handles missing and malformed profiles, real fallback IDs, and sensitive notes', () => {
  assert.match(createNoteCard(note).author, /^npub1/)
  assert.match(createNoteCard(note, { ...note, content: 'null' }).author, /^npub1/)
  assert.match(createNoteCard(note, { ...note, content: '{broken' }).author, /^npub1/)
  const card = createNoteCard({
    ...note,
    tags: [['content-warning', 'test']],
    content: 'Hidden fixture'
  })
  assert.equal(card.text, 'Sensitive content')
  assert.ok(card.sensitive)
})

test('voice messages and explicit audio MIME types override MP4/WebM extensions', () => {
  assert.deepEqual(
    createNoteCard({ ...note, kind: 1222, content: 'https://example.com/voice.mp4' }).media,
    ['Audio']
  )
  const card = createNoteCard({
    ...note,
    content: 'https://example.com/audio.webm',
    tags: [['imeta', 'url https://example.com/audio.webm', 'm audio/webm']]
  })
  assert.deepEqual(card.media, ['Audio'])
  assert.equal(card.text, 'Audio note')
})

test('escapes untrusted text and colours the card for its author', () => {
  const card = createNoteCard({ ...note, content: '<script>alert("test")</script>' })
  const html = renderNoteCard(card)
  assert.ok(html.includes('&lt;script&gt;'))
  assert.ok(!html.includes('<script>alert('))
  assert.equal(card.hue, haloHue(note.pubkey))
  assert.ok(html.includes(`hsl(${card.hue} 92% 66%)`))
  assert.equal(escapeHtml('"<&'), '&quot;&lt;&amp;')
})

test('shows the first picture of a note, but never a sensitive one', () => {
  const content =
    'Look https://example.com/a.mp4 https://example.com/b.jpg https://example.com/c.png'
  assert.equal(createNoteCard({ ...note, content }).photo, 'https://example.com/b.jpg')
  assert.equal(createNoteCard(note).photo, '')
  const tags = [['content-warning', '']]
  assert.equal(createNoteCard({ ...note, content, tags }).photo, '')
  const html = renderNoteCard(
    createNoteCard({ ...note, content }),
    '',
    'data:image/png;base64,AA=='
  )
  assert.ok(html.includes('class="photo"') && !html.includes('https://example.com/b.jpg'))
})

test('metadata is origin-specific, versioned, and includes large-image Twitter tags', () => {
  const metadata = noteMetadata(
    new URL('https://halo-staging.example/notes/test'),
    nip19.noteEncode(note.id)
  )
  assert.match(metadata, /https:\/\/halo-staging.example\/og\/notes\/note1/)
  assert.match(metadata, /\.png\?v=4/)
  assert.match(metadata, /summary_large_image/)
  assert.match(metadata, /og:image:width" content="1200/)
  assert.match(metadata, /og:image:height" content="630/)
})

test('note page metadata uses cleaned note text with Unicode-safe title and description limits', () => {
  const content = `${'😀 '.repeat(60)}<script>untrusted</script> ${'detail '.repeat(90)}`
  const metadata = createNotePageMetadata({ ...note, content })
  assert.ok(Array.from(metadata.title).length <= 90)
  assert.ok(Array.from(metadata.description).length <= 320)
  assert.ok(metadata.title.endsWith('…'))
  assert.ok(metadata.description.endsWith('…'))
  assert.match(metadata.title, /^😀/)

  const html = noteMetadata(new URL('https://haloapp.fyi/notes/test'), note.id, metadata)
  assert.ok(html.includes('&lt;script&gt;untrusted&lt;/script&gt;'))
  assert.ok(!html.includes('<script>untrusted</script>'))
  assert.match(html, /name="description" content="😀/)
  assert.match(html, /twitter:title" content="😀/)
  assert.match(html, /twitter:description" content="😀/)
})

test('sensitive and media-only notes produce safe readable metadata', () => {
  assert.deepEqual(
    createNotePageMetadata({
      ...note,
      tags: [['content-warning', 'test']],
      content: 'Private fixture'
    }),
    { title: 'Sensitive content', description: 'Sensitive content' }
  )
  assert.deepEqual(createNotePageMetadata({ ...note, content: 'https://example.com/image.png' }), {
    title: 'Image note',
    description: 'Image note'
  })
})

test('metadata cache serves actual content to previews while browser navigations prefetch', async () => {
  class FixtureCache {
    entries = new Map<string, Response>()

    async match(request: Request) {
      return this.entries.get(request.url)?.clone()
    }

    async put(request: Request, response: Response) {
      this.entries.set(request.url, response.clone())
    }
  }
  const cache = new FixtureCache()
  const pending: Promise<unknown>[] = []
  const ctx = { waitUntil: (promise: Promise<unknown>) => pending.push(promise) }
  const reference = parseNoteReference(note.id)!
  const url = new URL(`https://haloapp.fyi/notes/${note.id}`)
  let fetches = 0
  let finishFetch: (() => void) | undefined
  const fetchNote = async () => {
    fetches += 1
    await new Promise<void>((resolve) => {
      finishFetch = resolve
    })
    return { ...note, content: 'Fetched fixture metadata' }
  }

  const browserMetadata = await resolveNotePageMetadata(
    new Request(url, {
      headers: { 'Sec-Fetch-Dest': 'document', 'Sec-Fetch-Mode': 'navigate' }
    }),
    url,
    reference,
    ctx,
    { cache, fetchNote }
  )
  assert.deepEqual(browserMetadata, {
    title: 'Note on Halo',
    description: 'Open this note on Halo'
  })
  assert.equal(fetches, 1)
  finishFetch!()
  await Promise.all(pending)

  const previewMetadata = await resolveNotePageMetadata(
    new Request(url, { headers: { 'User-Agent': 'curl/8.0' } }),
    url,
    reference,
    ctx,
    { cache, fetchNote }
  )
  assert.deepEqual(previewMetadata, {
    title: 'Fetched fixture metadata',
    description: 'Fetched fixture metadata'
  })
  assert.equal(fetches, 1)
  assert.match(noteMetadataCacheKey(url, reference).url, /haloapp\.fyi\/og\/cache\/note-metadata\//)
  assert.match(noteMetadataCacheKey(url, reference).url, /v=1/)
})

test('unknown clients fetch on cache misses while unavailable and HEAD requests retain a safe fallback', async () => {
  class FixtureCache {
    puts = 0

    async match() {
      return undefined
    }

    async put() {
      this.puts += 1
    }
  }
  const cache = new FixtureCache()
  const ctx = { waitUntil: () => undefined }
  const reference = parseNoteReference(note.id)!
  const url = new URL(`https://haloapp.fyi/notes/${note.id}`)
  let fetches = 0
  const unavailable = async () => {
    fetches += 1
    return null
  }
  const metadata = await resolveNotePageMetadata(
    new Request(url, { headers: { 'User-Agent': 'Go-http-client/1.1' } }),
    url,
    reference,
    ctx,
    { cache, fetchNote: unavailable }
  )
  assert.deepEqual(metadata, { title: 'Note on Halo', description: 'Open this note on Halo' })
  assert.equal(fetches, 1)
  assert.equal(cache.puts, 0)

  await resolveNotePageMetadata(new Request(url, { method: 'HEAD' }), url, reference, ctx, {
    cache,
    fetchNote: unavailable
  })
  assert.equal(fetches, 1)
  assert.equal(
    isFastNoteNavigation(new Request(url, { headers: { 'User-Agent': 'curl/8.0' } })),
    false
  )
  assert.equal(
    isFastNoteNavigation(
      new Request(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Twitterbot/1.0)' } })
    ),
    false
  )
  assert.equal(
    isFastNoteNavigation(new Request(url, { headers: { 'User-Agent': 'Googlebot/2.1' } })),
    false
  )
  assert.equal(
    isFastNoteNavigation(new Request(url, { headers: { 'User-Agent': 'Bingbot/2.0' } })),
    false
  )
})

test('outbound requests exclude arbitrary relays, private addresses, and active SVG avatars', () => {
  assert.ok(
    !previewRelays(['wss://127.0.0.1', 'wss://private.example']).includes('wss://private.example')
  )
  for (const value of [
    'http://example.com/a',
    'https://127.0.0.1/a',
    'https://[::1]/a',
    'https://metadata.internal/a',
    'https://user:pass@example.com/a',
    'https://example.com:444/a',
    'data:image/svg+xml,<svg/>',
    'https://haloapp.fyi/a'
  ]) {
    assert.equal(publicImageUrl(value), null, value)
  }
  assert.equal(publicImageUrl('https://example.com/avatar.jpg')?.hostname, 'example.com')
})

test('relay retrieval verifies signatures and filters mismatched event IDs', async () => {
  const wrongNote = finalizeEvent(
    { kind: 1, created_at: 1700000001, tags: [], content: 'Other fixture' },
    secret
  )
  class FixtureSocket extends EventTarget {
    accept() {}
    close() {}
    send(value: string) {
      const subscription = JSON.parse(value)[1]
      queueMicrotask(() => {
        for (const event of [{ ...note, content: 'Tampered fixture' }, wrongNote, note]) {
          this.dispatchEvent(
            new MessageEvent('message', { data: JSON.stringify(['EVENT', subscription, event]) })
          )
        }
        this.dispatchEvent(
          new MessageEvent('message', { data: JSON.stringify(['EOSE', subscription]) })
        )
      })
    }
  }
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () => {
    const response = new Response(null)
    Object.defineProperty(response, 'webSocket', { value: new FixtureSocket() })
    return response
  }
  try {
    const events = await queryRelay('wss://nos.lol', { ids: [note.id], kinds: [1] })
    assert.deepEqual(
      events.map((event) => event.id),
      [note.id]
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})
