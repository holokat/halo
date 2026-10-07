import assert from 'node:assert/strict'
import test from 'node:test'
import { finalizeEvent, generateSecretKey, nip19 } from 'nostr-tools'
import { publicImageUrl } from './assets'
import { renderNoteCard } from './card'
import { noteMetadata } from './index'
import { createNoteCard, escapeHtml, noteGradient, parseNoteReference, truncateText } from './note'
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

test('escapes untrusted text and produces stable, varied gradients', () => {
  const card = createNoteCard({ ...note, content: '<script>alert("test")</script>' })
  const html = renderNoteCard(card, 'data:image/png;base64,test')
  assert.ok(html.includes('&lt;script&gt;'))
  assert.ok(!html.includes('<script>alert('))
  assert.equal(noteGradient(note.id), noteGradient(note.id))
  assert.notEqual(
    noteGradient('00000000'.padEnd(64, '0')),
    noteGradient('abcdef12'.padEnd(64, '0'))
  )
  assert.equal(escapeHtml('"<&'), '&quot;&lt;&amp;')
})

test('metadata is origin-specific, versioned, and includes large-image Twitter tags', () => {
  const metadata = noteMetadata(
    new URL('https://halo-staging.example/notes/test'),
    nip19.noteEncode(note.id)
  )
  assert.match(metadata, /https:\/\/halo-staging.example\/og\/notes\/note1/)
  assert.match(metadata, /\.png\?v=1/)
  assert.match(metadata, /summary_large_image/)
  assert.match(metadata, /og:image:width" content="1200/)
  assert.match(metadata, /og:image:height" content="630/)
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
