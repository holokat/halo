import assert from 'node:assert/strict'
import test from 'node:test'
import type { Event } from 'nostr-tools'
import { getNextVersionTime, keepNewestVersions } from './list-versions.ts'

const list = (id: string, d: string, created_at: number, pubkey = 'me'): Event => ({
  id,
  pubkey,
  created_at,
  kind: 39089,
  tags: [['d', d]],
  content: '',
  sig: ''
})

test('only the newest version of each list is kept', () => {
  const old = list('a', 'bakers', 1)
  const current = list('b', 'bakers', 2)
  const other = list('c', 'friends', 1)
  const sameNameByOther = list('d', 'bakers', 1, 'them')
  assert.deepEqual(keepNewestVersions([current, old, other, sameNameByOther]), [
    current,
    other,
    sameNameByOther
  ])
})

test('a change is always later than the version before it', () => {
  assert.equal(getNextVersionTime(undefined, 10), 10)
  assert.equal(getNextVersionTime(list('a', 'x', 10), 10), 11)
  assert.equal(getNextVersionTime(list('a', 'x', 5), 10), 10)
})
