import { BoundedMap } from '@/lib/bounded-map'
import { compareEvents } from '@/lib/event'
import { filterExpiredEvents } from '@/lib/event-expiration'
import indexedDb from '@/services/indexed-db.service'
import { generateMultipleTimelinesKey, generateTimelineKey } from '@/services/client/timeline-key'
import { TSubRequestFilter } from '@/types'
import { Event as NEvent, Filter } from 'nostr-tools'
import { ClientQueryHost } from './query'
import {
  buildTimelineRefs,
  compareTimelineRefs,
  getCompleteUntil,
  getSingleTimelines,
  isFullPage,
  mergeTimelineRefs,
  sortEventsDesc,
  TPageHost,
  TTimelineRef
} from './timeline-pages'

export { loadMoreTimeline } from './timeline-pages'
export type { TTimeline } from './timeline-pages'

import dayjs from 'dayjs'

export const TIMELINE_CACHE_MAX = 64
const RECENT_FEED_CACHE_MAX_EVENTS = 120
/** Notes that arrive before any relay has finished are shown after this long. */
const STREAM_FLUSH_MS = 200
/** With a saved feed already on screen, wait a little longer and change it once. */
const SEEDED_FIRST_FLUSH_MS = 900
/** Later arrivals are grouped, so a busy feed re-renders a few times a second at most. */
const FLUSH_INTERVAL_MS = 350
const MAX_RELAYS_BEFORE_FIRST_PAINT = 3

export interface ClientTimelineHost extends ClientQueryHost, TPageHost {
  subscribe(
    urls: string[],
    filter: Filter | Filter[],
    callbacks: {
      onevent?: (evt: NEvent) => void
      oneose?: (eosed: boolean) => void
      onclose?: (url: string, reason: string) => void
      startLogin?: () => void
      onAllClose?: (reasons: string[]) => void
    }
  ): { close: () => void }
}

export function generateClientTimelineKey(urls: string[], filter: Filter) {
  return generateTimelineKey(urls, filter)
}

export function generateClientMultipleTimelinesKey(
  subRequests: { urls: string[]; filter: Filter }[]
) {
  return generateMultipleTimelinesKey(subRequests)
}

async function subscribeSingleTimeline(
  host: ClientTimelineHost,
  urls: string[],
  filter: TSubRequestFilter,
  {
    onEvents,
    onNew,
    onClose
  }: {
    onEvents: (events: NEvent[], eosed: boolean) => void
    onNew: (evt: NEvent) => void
    onClose?: (url: string, reason: string) => void
  },
  {
    startLogin,
    needSort = true
  }: {
    startLogin?: () => void
    needSort?: boolean
  } = {}
) {
  const relays = Array.from(new Set(urls))
  const key = generateClientTimelineKey(relays, filter)
  const timeline = host.timelines.get(key)
  let cachedEvents: NEvent[] = []
  let since: number | undefined

  if (timeline?.type === 'single' && timeline.refs.length && needSort) {
    cachedEvents = (
      await host.eventDataLoader.loadMany(timeline.refs.slice(0, filter.limit).map(([id]) => id))
    ).filter((evt) => !!evt && !(evt instanceof Error)) as NEvent[]

    if (cachedEvents.length) {
      void host.prefetchProfilesForEvents(cachedEvents)
      onEvents([...cachedEvents], false)
      since = cachedEvents[0].created_at
    }
  }

  let events: NEvent[] = []
  let eosedAt: number | null = null
  let streamTimer: ReturnType<typeof setTimeout> | undefined
  const streamEarly = () => {
    if (streamTimer !== undefined || !needSort) return
    streamTimer = setTimeout(() => {
      if (eosedAt) return
      onEvents(sortEventsDesc([...events, ...cachedEvents]).slice(0, filter.limit), false)
    }, STREAM_FLUSH_MS)
  }
  const subCloser = host.subscribe(relays, since ? { ...filter, since } : filter, {
    startLogin,
    onevent: (evt: NEvent) => {
      host.addEventToCache(evt)
      if (!eosedAt) {
        events.push(evt)
        streamEarly()
        return
      }

      if (evt.created_at > eosedAt) {
        void host.prefetchProfilesForEvents([evt])
        onNew(evt)
      }

      const timeline = host.timelines.get(key)
      if (!timeline || timeline.type !== 'single' || !timeline.refs.length) {
        return
      }

      let idx = 0
      for (const ref of timeline.refs) {
        if (evt.created_at > ref[1] || (evt.created_at === ref[1] && evt.id < ref[0])) {
          break
        }
        if (evt.created_at === ref[1] && evt.id === ref[0]) {
          return
        }
        idx++
      }

      if (idx >= timeline.refs.length) return

      timeline.refs.splice(idx, 0, [evt.id, evt.created_at])
    },
    oneose: (eosed) => {
      if (eosed && !eosedAt) {
        eosedAt = dayjs().unix()
      }

      if (!needSort) {
        void host.prefetchProfilesForEvents(events)
        onEvents([...events], !!eosedAt)
        return
      }

      if (!eosed) {
        events = sortEventsDesc(events).slice(0, filter.limit)
        const eventsToShow = sortEventsDesc([...events, ...cachedEvents]).slice(0, filter.limit)
        void host.prefetchProfilesForEvents(eventsToShow)
        onEvents(eventsToShow, false)
        return
      }

      events = sortEventsDesc(events).slice(0, filter.limit)
      const existingTimeline = host.timelines.get(key)

      if (
        !existingTimeline ||
        existingTimeline.type !== 'single' ||
        !existingTimeline.refs.length
      ) {
        host.timelines.set(key, {
          type: 'single',
          refs: buildTimelineRefs(events),
          filter,
          urls: relays,
          oldest: events[events.length - 1]?.created_at,
          hasMore: isFullPage(events.length, filter.limit),
          askedAt: Date.now()
        })
        void host.prefetchProfilesForEvents(events)
        onEvents([...events], true)
        return
      }

      const firstRef = existingTimeline.refs[0]
      const newRefs = events
        .filter((evt) => compareTimelineRefs([evt.id, evt.created_at], firstRef) < 0)
        .map((evt) => [evt.id, evt.created_at] as TTimelineRef)

      if (events.length >= filter.limit) {
        existingTimeline.refs = newRefs
        existingTimeline.oldest = events[events.length - 1].created_at
        existingTimeline.hasMore = true
        void host.prefetchProfilesForEvents(events)
        onEvents([...events], true)
        return
      }

      existingTimeline.refs = mergeTimelineRefs(existingTimeline.refs, newRefs)
      const eventsToShow = sortEventsDesc([...events, ...cachedEvents]).slice(0, filter.limit)
      void host.prefetchProfilesForEvents(eventsToShow)
      onEvents(eventsToShow, true)
    },
    onclose: onClose
  })

  return {
    timelineKey: key,
    closer: () => {
      clearTimeout(streamTimer)
      onEvents = () => {}
      onNew = () => {}
      subCloser.close()
    }
  }
}

export async function subscribeTimeline(
  host: ClientTimelineHost,
  subRequests: { urls: string[]; filter: TSubRequestFilter }[],
  {
    onEvents,
    onNew,
    onClose
  }: {
    /** Older than `completeUntil` (0 when everything is here) some notes are still missing. */
    onEvents: (events: NEvent[], eosed: boolean, completeUntil: number) => void
    onNew: (evt: NEvent) => void
    onClose?: (url: string, reason: string) => void
  },
  {
    startLogin,
    needSort = true,
    recentFeedKey,
    initialEoseThreshold
  }: {
    startLogin?: () => void
    needSort?: boolean
    /** Name of a saved feed (see IndexedDB `recentFeeds`) to start from. */
    recentFeedKey?: string
    initialEoseThreshold?: number
  } = {}
) {
  const newEventIdSet = new Set<string>()
  const requestCount = subRequests.length
  const threshold =
    typeof initialEoseThreshold === 'number' && Number.isFinite(initialEoseThreshold)
      ? Math.max(1, Math.min(requestCount, Math.floor(initialEoseThreshold)))
      : Math.min(Math.floor(requestCount / 2), MAX_RELAYS_BEFORE_FIRST_PAINT)
  const key = generateClientMultipleTimelinesKey(subRequests)
  const displayLimit = subRequests.length
    ? Math.max(...subRequests.map(({ filter }) => filter.limit ?? 0), 50)
    : 50
  const renderLimit = Math.min(displayLimit, RECENT_FEED_CACHE_MAX_EVENTS)
  let knownEventIdSet = new Set<string>()
  let knownEvents: NEvent[] = []
  let eosedCount = 0
  let isSeeded = false
  let lastFlushAt = 0
  let flushTimer: ReturnType<typeof setTimeout> | undefined
  const childTimelineKeys = subRequests.map(({ urls, filter }) =>
    generateClientTimelineKey(Array.from(new Set(urls)), filter)
  )
  const answeredKeys = new Set<string>()

  const updateMergedTimeline = () => {
    host.timelines.set(key, {
      type: 'merged',
      refs: buildTimelineRefs(knownEvents),
      childKeys: childTimelineKeys
    })
  }

  const flush = () => {
    clearTimeout(flushTimer)
    flushTimer = undefined
    lastFlushAt = Date.now()
    knownEvents = sortEventsDesc(knownEvents)
    const completeUntil = needSort
      ? getCompleteUntil(getSingleTimelines(host, Array.from(answeredKeys)))
      : 0
    const eventsToShow = knownEvents
      .filter((evt) => evt.created_at >= completeUntil)
      .slice(0, displayLimit)
    updateMergedTimeline()
    void host.prefetchProfilesForEvents(eventsToShow)
    onEvents(eventsToShow, eosedCount >= requestCount, completeUntil)
  }

  const scheduleFlush = () => {
    if (eosedCount >= requestCount) {
      flush()
      return
    }

    if (flushTimer !== undefined) {
      if (lastFlushAt || eosedCount < threshold || isSeeded) return
      clearTimeout(flushTimer)
    }

    const wait = lastFlushAt
      ? Math.max(0, FLUSH_INTERVAL_MS - (Date.now() - lastFlushAt))
      : isSeeded
        ? SEEDED_FIRST_FLUSH_MS
        : eosedCount >= threshold
          ? 0
          : STREAM_FLUSH_MS
    flushTimer = setTimeout(flush, wait)
  }

  if (recentFeedKey && needSort) {
    const cachedFeed = await indexedDb.getRecentFeed(recentFeedKey).catch(() => null)
    if (cachedFeed?.length) {
      knownEvents = filterExpiredEvents(cachedFeed.slice(0, renderLimit)).sort((a, b) =>
        compareEvents(b, a)
      )
      knownEventIdSet = new Set(knownEvents.map((evt) => evt.id))
      knownEvents.forEach((evt) => {
        host.addEventToCache(evt)
      })
      isSeeded = knownEvents.length > 0
      void host.prefetchProfilesForEvents(knownEvents)
      onEvents([...knownEvents], false, 0)
    }
  }

  const subs = await Promise.all(
    subRequests.map(({ urls, filter }, index) =>
      subscribeSingleTimeline(
        host,
        urls,
        filter,
        {
          onEvents: (_events, _eosed) => {
            if (_eosed) {
              eosedCount++
              answeredKeys.add(childTimelineKeys[index])
            }

            _events.forEach((evt) => {
              if (knownEventIdSet.has(evt.id)) return
              knownEventIdSet.add(evt.id)
              knownEvents.push(evt)
            })
            scheduleFlush()
          },
          onNew: (evt) => {
            if (newEventIdSet.has(evt.id)) return
            newEventIdSet.add(evt.id)
            void host.prefetchProfilesForEvents([evt])
            onNew(evt)
          },
          onClose
        },
        { startLogin, needSort }
      )
    )
  )

  updateMergedTimeline()

  return {
    closer: () => {
      clearTimeout(flushTimer)
      onEvents = () => {}
      onNew = () => {}
      subs.forEach((sub) => {
        sub.closer()
      })
    },
    timelineKey: key
  }
}
