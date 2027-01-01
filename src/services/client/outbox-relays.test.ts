import assert from 'node:assert/strict'
import test from 'node:test'
import { pickOutboxRelays } from './outbox-relays'

const people = (...names: string[]) => new Set(names)

test('everyone is covered, even people on a relay nobody else uses', () => {
  const picked = pickOutboxRelays(
    { 'wss://big': people('a', 'b', 'c'), 'wss://two': people('a', 'b'), 'wss://rare': people('z') },
    1
  )
  const reached = new Set(picked.flatMap(([, authors]) => authors))
  assert.deepEqual([...reached].sort(), ['a', 'b', 'c', 'z'])
})

test('relays that only repeat what is already covered twice are left out', () => {
  const picked = pickOutboxRelays(
    {
      'wss://one': people('a', 'b'),
      'wss://two': people('a', 'b'),
      'wss://three': people('a', 'b'),
      'wss://four': people('a')
    },
    10
  )
  assert.equal(picked.length, 2)
})

test('past the limit a relay must reach someone new', () => {
  const relays: Record<string, Set<string>> = {}
  for (let i = 0; i < 60; i++) relays[`wss://r${i}`] = people('a', `p${i % 20}`)
  const picked = pickOutboxRelays(relays, 14)
  assert.ok(picked.length <= 21, `${picked.length} relays`)
  assert.equal(new Set(picked.flatMap(([, authors]) => authors)).size, 21)
})
