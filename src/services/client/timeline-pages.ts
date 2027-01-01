import { BoundedMap } from '@/lib/bounded-map'
import { compareEvents } from '@/lib/compare-events'
import { filterExpiredEvents } from '@/lib/event-expiration'
import { TSubRequestFilter } from '@/types'
import { Event as NEvent, Filter } from 'nostr-tools'

export type TTimelineRef = [string, number]
export type TSingleTimeline = {
  type: 'single'
  refs: TTimelineRef[]
  filter: TSubRequestFilter
  urls: string[]
  /** How far back these relays have been read, and whether they seem to have more. */
  oldest?: number
  hasMore: boolean
  askedAt: number
}
export type TMergedTimeline = {
  type: 'merged'
  refs: TTimelineRef[]
  childKeys: string[]
}
export type TTimeline = TSingleTimeline | TMergedTimeline

/** A request that brings at least this many notes probably has older ones too. */
const FULL_PAGE = 50
const PAGE_TIMEOUT_MS = 5000
const MAX_PAGE_ROUNDS = 5
/** Relays that had nothing older are asked again after this long. */
const RETRY_QUIET_MS = 60_000

export interface TPageHost {
  timelines: BoundedMap<string, TTimeline>
  eventDataLoader: {
    loadMany(ids: string[]): Promise<(NEvent | undefined | Error)[]>
  }
  addEventToCache(event: NEvent): void
  prefetchProfilesForEvents(events: NEvent[]): Promise<void>
  query(
    urls: string[],
    filter: Filter | Filter[],
    onevent?: (evt: NEvent) => void,
    options?: {
      timeoutMs?: number
      eoseThreshold?: number
    }
  ): Promise<NEvent[]>
}

export function compareTimelineRefs(a: TTimelineRef, b: TTimelineRef) {
  if (a[1] !== b[1]) {
    return b[1] - a[1]
  }
  if (a[0] !== b[0]) {
    return a[0] < b[0] ? -1 : 1
  }
  return 0
}

export function sortEventsDesc(events: NEvent[]) {
  return events.sort((a, b) => compareEvents(b, a))
}

export function buildTimelineRefs(events: NEvent[]) {
  return sortEventsDesc([...events]).map((evt) => [evt.id, evt.created_at] as TTimelineRef)
}

export function mergeTimelineRefs(refs: TTimelineRef[], eventsOrRefs: NEvent[] | TTimelineRef[]) {
  const refMap = new Map<string, number>()

  refs.forEach(([id, createdAt]) => {
    refMap.set(id, createdAt)
  })

  eventsOrRefs.forEach((value) => {
    if (Array.isArray(value)) {
      refMap.set(value[0], value[1])
      return
    }

    refMap.set(value.id, value.created_at)
  })

  return Array.from(refMap.entries())
    .map(([id, createdAt]) => [id, createdAt] as TTimelineRef)
    .sort((a, b) => compareTimelineRefs(a, b))
}

async function loadEventsFromRefs(host: TPageHost, refs: TTimelineRef[]) {
  if (refs.length === 0) return []

  return filterExpiredEvents(
    await host.eventDataLoader
      .loadMany(refs.map(([id]) => id))
      .then((events) => events.filter((evt) => !!evt && !(evt instanceof Error)) as NEvent[])
  )
}

export const isFullPage = (count: number, limit = FULL_PAGE) => count >= Math.min(limit, FULL_PAGE)

/**
 * How far back the merged feed is complete. A busy relay's newest notes may cover an hour while a
 * quiet one's cover a month; older than the busy one's last note, there are gaps.
 */
export function getCompleteUntil(timelines: Pick<TSingleTimeline, 'oldest' | 'hasMore'>[]) {
  return Math.max(0, ...timelines.filter((one) => one.hasMore).map((one) => one.oldest ?? 0))
}

export function getSingleTimelines(host: TPageHost, keys: string[]) {
  return keys
    .map((key) => host.timelines.get(key))
    .filter((timeline): timeline is TSingleTimeline => timeline?.type === 'single')
}

/** The next notes at or before `until`, without skipping what a busy relay has not sent yet. */
export async function loadMoreTimeline(
  host: TPageHost,
  key: string,
  until: number,
  limit: number
) {
  const timeline = host.timelines.get(key)
  if (!timeline) return []

  const children =
    timeline.type === 'single' ? [timeline] : getSingleTimelines(host, timeline.childKeys)

  for (let round = 0; ; round++) {
    const older = mergeTimelineRefs(
      [],
      [timeline, ...children].flatMap(({ refs }) =>
        refs.filter(([, createdAt]) => createdAt <= until)
      )
    )
    const completeUntil = getCompleteUntil(children)
    const ready = older.filter(([, createdAt]) => createdAt >= completeUntil)

    // Only relays read less far back than this page needs can still change it.
    const pageEnd = older.length >= limit ? older[limit - 1][1] : 0
    const lagging = children.filter(
      (child) =>
        (child.hasMore && (child.oldest ?? 0) > pageEnd) ||
        (round === 0 &&
          !child.hasMore &&
          older.length < limit &&
          Date.now() - child.askedAt > RETRY_QUIET_MS)
    )

    if (ready.length >= limit || !lagging.length || round >= MAX_PAGE_ROUNDS) {
      const page = (ready.length ? ready : older).slice(0, limit)
      const events = sortEventsDesc(await loadEventsFromRefs(host, page))
      void host.prefetchProfilesForEvents(events)
      return events
    }

    await Promise.all(lagging.map((child) => readFurtherBack(host, child, until)))
  }
}

async function readFurtherBack(host: TPageHost, timeline: TSingleTimeline, until: number) {
  const events = await host.query(
    timeline.urls,
    {
      ...timeline.filter,
      until: Math.min(timeline.oldest ?? until, until),
      limit: Math.max(timeline.filter.limit ?? 0, FULL_PAGE)
    },
    undefined,
    { timeoutMs: PAGE_TIMEOUT_MS }
  )
  timeline.askedAt = Date.now()

  const known = new Set(timeline.refs.map(([id]) => id))
  const newEvents = events.filter((evt) => !known.has(evt.id))
  timeline.hasMore = newEvents.length > 0 && isFullPage(events.length)
  if (!newEvents.length) return

  newEvents.forEach((evt) => host.addEventToCache(evt))
  timeline.refs = mergeTimelineRefs(timeline.refs, newEvents)
  timeline.oldest = Math.min(...events.map((evt) => evt.created_at))
}
