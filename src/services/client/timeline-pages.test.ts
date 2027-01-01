import assert from 'node:assert/strict'
import test from 'node:test'
import { Event, Filter } from 'nostr-tools'
import { BoundedMap } from '@/lib/bounded-map'
import {
  buildTimelineRefs,
  getCompleteUntil,
  isFullPage,
  loadMoreTimeline,
  TPageHost,
  TSingleTimeline
} from './timeline-pages'

const NOW = Math.floor(Date.now() / 1000)
const MINUTE = 60
const PAGE = 100

const notes = (relay: string, count: number, every: number): Event[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${relay}-${index}`,
    created_at: NOW - index * every,
    kind: 1,
    pubkey: relay,
    tags: [],
    content: '',
    sig: ''
  }))

/** A feed over several relays, right after each has sent its newest notes. */
function openFeed(relays: Record<string, Event[]>) {
  const cache = new Map<string, Event>()
  const timelines = new BoundedMap<string, any>(64)
  const host: TPageHost = {
    timelines,
    eventDataLoader: { loadMany: async (ids) => ids.map((id) => cache.get(id)) },
    addEventToCache: (event) => void cache.set(event.id, event),
    prefetchProfilesForEvents: async () => {},
    query: async ([url], filter) => {
      const { until = NOW, limit } = filter as Filter
      return relays[url].filter((note) => note.created_at <= until).slice(0, limit)
    }
  }
  const children = Object.entries(relays).map(([url, all]): TSingleTimeline => {
    const newest = all.slice(0, PAGE)
    newest.forEach(host.addEventToCache)
    const child: TSingleTimeline = {
      type: 'single',
      refs: buildTimelineRefs(newest),
      filter: { limit: PAGE },
      urls: [url],
      oldest: newest[newest.length - 1]?.created_at,
      hasMore: isFullPage(newest.length, PAGE),
      askedAt: Date.now()
    }
    timelines.set(url, child)
    return child
  })
  timelines.set('feed', { type: 'merged', refs: [], childKeys: Object.keys(relays) })
  return { host, completeUntil: getCompleteUntil(children) }
}

test('a busy relay leaves no gap behind, however far down the reader goes', async () => {
  const relays = {
    busy: notes('busy', 900, MINUTE),
    quiet: notes('quiet', 60, 12 * 60 * MINUTE),
    rare: notes('rare', 3, 60 * MINUTE)
  }
  const { host, completeUntil } = openFeed(relays)
  const all = Object.values(relays).flat()
  const shown = all.filter((note) => note.created_at >= completeUntil)
  assert.equal(completeUntil, NOW - 99 * MINUTE)

  let until = completeUntil - 1
  while (shown.length < 700) {
    const more = await loadMoreTimeline(host, 'feed', until, PAGE)
    assert.ok(more.length > 0)
    shown.push(...more)
    until = more[more.length - 1].created_at - 1
  }

  const ids = new Set(shown.map((note) => note.id))
  assert.equal(ids.size, shown.length, 'no note twice')
  const skipped = all.filter((note) => note.created_at > until && !ids.has(note.id))
  assert.deepEqual(skipped, [])
})

test('the feed ends once every relay has been read to the end', async () => {
  const { host } = openFeed({ a: notes('a', 120, MINUTE), b: notes('b', 5, MINUTE) })
  const rest = await loadMoreTimeline(host, 'feed', NOW - 100 * MINUTE, PAGE)
  assert.equal(rest.length, 20)
  assert.deepEqual(await loadMoreTimeline(host, 'feed', NOW - 500 * MINUTE, PAGE), [])
})

test('a relay that stops answering does not stop the others', async () => {
  const { host } = openFeed({ a: notes('a', 300, MINUTE), b: notes('b', 300, MINUTE) })
  const answer = host.query
  host.query = async (urls, filter) => (urls[0] === 'b' ? [] : answer(urls, filter))
  const more = await loadMoreTimeline(host, 'feed', NOW - 100 * MINUTE, PAGE)
  assert.equal(more.length, PAGE)
})
