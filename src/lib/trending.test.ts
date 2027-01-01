import assert from 'node:assert/strict'
import test from 'node:test'
import type { Event } from 'nostr-tools'
import {
  countPeople,
  engagementFilters,
  isInOtherScript,
  mostPopular,
  rankTrending,
  tidyTrending
} from './trending.ts'

const NOW = 1_800_000_000
const id = (n: number) => n.toString(16).padStart(64, '0')
const make = (n: number, event: Partial<Event> = {}): Event => ({
  id: id(n),
  pubkey: `author-${n}`,
  created_at: NOW - 3600,
  kind: 1,
  tags: [],
  content: `note ${n}`,
  sig: '',
  ...event
})
const like = (n: number, note: number, pubkey: string, event: Partial<Event> = {}) =>
  make(n, {
    kind: 7,
    pubkey,
    content: '+',
    tags: [
      ['e', id(note)],
      ['p', `author-${note}`]
    ],
    ...event
  })

test('one account counts once, and likes of your own note or dislikes do not count', () => {
  const people = countPeople([
    like(10, 1, 'a'),
    like(11, 1, 'a', { content: '🔥' }),
    like(12, 1, 'b'),
    like(13, 1, 'author-1'),
    like(14, 1, 'c', { content: '-' }),
    like(15, 2, 'a')
  ])
  assert.equal(people.get(id(1)), 2)
  assert.deepEqual(mostPopular(people, 10), [id(1)])
})

test('the parts of the day cover all of it without overlapping', () => {
  const filters = engagementFilters(NOW, { parts: 4, hours: 24 })
  assert.equal(filters[0].until, NOW)
  filters.slice(1).forEach((filter, i) => assert.equal(filter.until, filters[i].since! - 1))
  assert.equal(filters[3].since, NOW - 24 * 3600 + 1)
})

test('old notes, replies, floods and repeated announcements are left out', () => {
  const flood = [1, 2, 3, 4].map((n) => make(n, { pubkey: 'flooder' }))
  const copies = [5, 6, 7].map((n) =>
    make(n, { content: `📰 In this week's issue: part ${n} https://example.com/${n}` })
  )
  const old = make(8, { created_at: NOW - 18 * 86400 })
  const reply = make(9, { tags: [['e', id(1), '', 'reply']] })
  const quote = make(10, { tags: [['e', id(1), '', 'mention']] })
  assert.deepEqual(
    tidyTrending([...flood, ...copies, old, reply, quote], NOW).map((event) => event.id),
    [1, 2, 5, 6, 10].map(id)
  )
})

test('notes in an alphabet the reader does not use come later, not never', () => {
  const japanese = make(1, { content: 'あけましておめでとうございます' })
  const english = make(2, { content: 'Happy new year to everyone' })
  const people = new Map([
    [id(1), 6],
    [id(2), 3]
  ])
  const order = (languages: string[]) =>
    rankTrending([japanese, english], people, { now: NOW, languages }).map((event) => event.id)
  assert.deepEqual(order(['en-US']), [id(2), id(1)])
  assert.deepEqual(order(['ja']), [id(1), id(2)])
  assert.equal(isInOtherScript('🔥 https://example.com/あけまして', ['en']), false)
})

test('one person posting the same thing twice shows once', () => {
  const again = [1, 2].map((n) =>
    make(n, { pubkey: 'same', content: `Surf and turf, the island life https://example.com/${n}` })
  )
  assert.deepEqual(tidyTrending(again, NOW), [again[0]])
})
