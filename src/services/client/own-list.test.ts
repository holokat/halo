import assert from 'node:assert/strict'
import test, { mock } from 'node:test'
import { Event } from 'nostr-tools'
import { findNewestList } from './own-list'

const list = (id: string, created_at: number) =>
  ({ id, created_at, kind: 3, pubkey: 'me', tags: [], content: '', sig: '' }) as Event

type TReply = { event?: Event; silent?: boolean; refuses?: boolean }

function poolOf(replies: Record<string, TReply>) {
  return {
    ensureRelay: async (url: string) => {
      const reply = replies[url]
      if (reply.refuses) throw new Error('no connection')
      return {
        subscribe: (_filters: unknown, params: any) => {
          if (!reply.silent) {
            if (reply.event) params.onevent(reply.event)
            params.oneose()
          }
          return { close: () => {} }
        }
      } as any
    }
  }
}

async function find(
  replies: Record<string, TReply>,
  known: Event | null = null,
  home: string[] = []
) {
  mock.timers.enable({ apis: ['setTimeout'] })
  try {
    const result = findNewestList(poolOf(replies), Object.keys(replies), {}, known, home)
    await new Promise((resolve) => setImmediate(resolve))
    mock.timers.tick(7000)
    return await result
  } finally {
    mock.timers.reset()
  }
}

test('the newest copy wins, wherever it is', async () => {
  const older = list('a', 10)
  const newest = list('b', 20)
  const both = await find({ x: { event: older }, y: { event: newest } })
  assert.equal(both.event, newest)
  assert.equal(both.confirmed, true)
  assert.equal((await find({ x: { event: older } }, newest)).event, newest)
})

test('an empty list is believed only when most relays answered', async () => {
  const most = await find({ x: {}, y: {}, z: { refuses: true } })
  assert.equal(most.confirmed, true)
  assert.deepEqual(
    most.relays.map(({ answered }) => answered),
    [true, true, false]
  )
  const few = await find({ x: {}, y: { silent: true }, z: { refuses: true } })
  assert.equal(few.confirmed, false)
})

test('silence is not an answer', async () => {
  const silent = await find({ x: { silent: true }, y: { silent: true } })
  assert.equal(silent.confirmed, false)
})

test('relays that are down do not block an answer that several others gave', async () => {
  const down = { refuses: true }
  const relays = { a: {}, b: {}, c: {}, d: {}, e: down, f: down, g: down, h: down, i: down }
  assert.equal((await find(relays)).confirmed, true)
  assert.equal((await find(relays, null, ['a', 'e'])).confirmed, true)
  // None of the relays this person publishes to answered, so the list may well exist there.
  assert.equal((await find(relays, null, ['e', 'f'])).confirmed, false)
  assert.equal((await find({ ...relays, d: down })).confirmed, false)
})
