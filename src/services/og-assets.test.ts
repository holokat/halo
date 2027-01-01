import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fetchAvatar } from '../../workers/og/assets'

const withAnswers = async (answers: Record<string, () => Response>, run: () => Promise<void>) => {
  const real = globalThis.fetch
  globalThis.fetch = (async (url: URL) => {
    const answer = answers[String(url)]
    if (!answer) throw new Error(`unexpected request to ${url}`)
    return answer()
  }) as typeof fetch
  try {
    await run()
  } finally {
    globalThis.fetch = real
  }
}
const goTo = (location: string) => () =>
  new Response(null, { status: 302, headers: { Location: location } })
const image = () => new Response('png', { headers: { 'Content-Type': 'image/png' } })

test('share cards follow photo hosts to their storage', () =>
  withAnswers(
    {
      'https://photos.example/a': goTo('/b'),
      'https://photos.example/b': goTo('https://storage.example/c.png'),
      'https://storage.example/c.png': image
    },
    async () =>
      assert.equal(await fetchAvatar('https://photos.example/a'), 'data:image/png;base64,cG5n')
  ))

test('share cards never follow a photo to a private address, or in circles', () =>
  withAnswers(
    {
      'https://photos.example/a': goTo('https://127.0.0.1/c.png'),
      'https://photos.example/b': goTo('http://storage.example/c.png'),
      'https://photos.example/c': goTo('https://photos.example/c')
    },
    async () => {
      for (const path of ['a', 'b', 'c']) {
        assert.equal(await fetchAvatar(`https://photos.example/${path}`), '')
      }
    }
  ))
