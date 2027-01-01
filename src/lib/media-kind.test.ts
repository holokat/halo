import assert from 'node:assert/strict'
import test from 'node:test'
import { getMediaKind, getYoutubePhoto } from './media-kind'

test('tells what an address shows from its ending', () => {
  assert.equal(getMediaKind({ url: 'https://a.test/b.mp4' }), 'video')
  assert.equal(getMediaKind({ url: 'https://a.test/b.MP3?x=1' }), 'audio')
  assert.equal(getMediaKind({ url: 'https://a.test/b.gif' }), 'photo')
  assert.equal(getMediaKind({ url: 'https://a.test/b' }), undefined)
  assert.equal(getMediaKind({ url: 'not an address' }), undefined)
})

test('believes the note over the ending', () => {
  assert.equal(getMediaKind({ url: 'https://a.test/b', mimeType: 'video/mp4' }), 'video')
  assert.equal(getMediaKind({ url: 'https://a.test/b.webm', mimeType: 'audio/webm' }), 'audio')
})

test('finds the picture of a YouTube video', () => {
  const photo = 'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg'
  assert.equal(getMediaKind({ url: 'https://youtu.be/dQw4w9WgXcQ' }), 'youtube')
  assert.equal(getYoutubePhoto('https://youtu.be/dQw4w9WgXcQ?t=4'), photo)
  assert.equal(getYoutubePhoto('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=4'), photo)
  assert.equal(getYoutubePhoto('https://www.youtube.com/shorts/dQw4w9WgXcQ'), photo)
})
