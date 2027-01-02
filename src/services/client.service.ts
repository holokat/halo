import {
  ARCHIVE_RELAY_URLS,
  DEFAULT_READ_RELAY_URLS,
  BIG_RELAY_URLS,
  ExtendedKind
} from '@/constants'
import { filterExpiredEvents, isEventExpired } from '@/lib/event-expiration'
import {
  compareEvents,
  getLatestEvent,
  getReplaceableCoordinate,
  getReplaceableCoordinateFromEvent,
  isReplaceableEvent
} from '@/lib/event'
import { BoundedMap } from '@/lib/bounded-map'
import {
  getInboxRelayUrlsFromEvent,
  getProfileFromEvent,
  getRelayListFromContactListEvent,
  getRelayListFromEvent
} from '@/lib/event-metadata'
import { getLiveStreamTagValue, LIVE_STREAM_RELAYS } from '@/lib/live-stream'
import { formatPubkey, isValidPubkey, pubkeyToNpub, userIdToPubkey } from '@/lib/pubkey'
import { getPubkeysFromPTags, getServersFromServerTags, tagNameEquals } from '@/lib/tag'
import {
  countPeople,
  engagementFilters,
  mostPopular,
  rankTrending,
  tidyTrending
} from '@/lib/trending'
import { isLocalNetworkUrl, isWebsocketUrl, normalizeUrl } from '@/lib/url'
import { isSafari } from '@/lib/utils'
import { SmartPool } from '@/lib/smart-pool'
import { isNewerProfile, ProfileArrivals } from '@/services/client/profile-arrivals'
import { getMetadataRelayTiers } from '@/services/client/metadata-relay-tiers'
import {
  prefetchProfilesForEvents,
  prefetchProfilesForPubkeys
} from '@/services/client/profile-prefetch'
import {
  type ClientQueryHost,
  defaultRelayUrls,
  query as queryEvents,
  querySync as querySyncEvents,
  subscribe as subscribeEvents
} from '@/services/client/query'
import {
  type ClientTimelineHost,
  loadMoreTimeline as loadMoreTimelineHelper,
  subscribeTimeline as subscribeTimelineHelper,
  TIMELINE_CACHE_MAX,
  TTimeline
} from '@/services/client/timeline'
import { findNewestList } from '@/services/client/own-list'
import { pickOutboxRelays } from '@/services/client/outbox-relays'
import {
  ISigner,
  TFeedSubRequest,
  TProfile,
  TPublishOptions,
  TRelayList,
  TSubRequestFilter
} from '@/types'
import DataLoader from 'dataloader'
import dayjs from 'dayjs'
import FlexSearch from 'flexsearch'
import i18next from 'i18next'
import { LRUCache } from 'lru-cache'
import { EventTemplate, Filter, kinds, Event as NEvent, nip19, VerifiedEvent } from 'nostr-tools'
import { AbstractRelay } from 'nostr-tools/abstract-relay'
import indexedDb from './indexed-db.service'
import discoveryService from './discovery.service'
import strangers from './strangers.service'
const REPLACEABLE_EVENT_CACHE_MAX = 4000
const EVENT_PROMISE_CACHE_MAX = 4000
const LIVE_STREAM_CACHE_MAX = 256
const METADATA_QUERY_TIMEOUT_MS = 2500
/** A missing name is asked for again, in case the relays were only busy. */
const PROFILE_RETRY_DELAYS_MS = [3000, 15_000]
const OUTBOX_AUTHOR_RELAY_LIMIT = 4
const OUTBOX_SAFARI_RELAY_LIMIT = 10
const OUTBOX_DISCOVERY_RELAY_LIMIT = 16
const OUTBOX_DISCOVERY_TIMEOUT_MS = 3000
const OUTBOX_DISCOVERY_EOSE_THRESHOLD = 0.5
/** Relays used to hear everyone twice; past this, a relay must reach someone no other does. */
const OUTBOX_MAIN_RELAY_LIMIT = 14
/** After the first relay answers, a moment for another to offer a newer list. */
const FOLLOWINGS_SETTLE_MS = 250
const NOTE_LOOKUP_TIMEOUT_MS = 5000
// A lookup stops before the slowest relays answer, so "has none" is only believed briefly.
const OUTBOX_MISS_TTL_MS = 60 * 1000
const TRENDING_FEED_KEY = 'trending'
const TRENDING_RELAY_URLS = ['wss://relay.primal.net/', 'wss://relay.damus.io/', 'wss://nos.lol/']
/** Where the latest notes of strangers are read before they are judged. */
const STRANGER_RELAY_URLS = [
  'wss://relay.primal.net/',
  'wss://relay.ditto.pub/',
  'wss://relay.damus.io/'
]
/** How long the relay's list waits for the better-ranked one before it is used. */
const TRENDING_RANKED_GRACE_MS = 400

type TAuthorRelayResolutionOptions = {
  authorRelayLimit?: number
  maxRelayCount?: number
  relayHintsByPubkey?: Map<string, string[]>
  cachedOnly?: boolean
}

type TRelayListLookupOptions = {
  refresh?: boolean
  /** Answer from this device only; never wait for a relay. */
  cachedOnly?: boolean
  relayHintsByPubkey?: Map<string, string[]>
  /** Skip the older way of listing relays, which means downloading everyone's whole follow list. */
  relayListOnly?: boolean
}

class ClientService extends EventTarget {
  static instance: ClientService

  signer?: ISigner
  pubkey?: string
  private pool: SmartPool

  // User's preferred relays for tiered fetching (read relays first, then favorites)
  private _preferredReadRelays: string[] = []
  private _preferredWriteRelays: string[] = []
  private _favoriteRelays: string[] = []

  private timelines = new BoundedMap<string, TTimeline>(TIMELINE_CACHE_MAX)
  private replaceableEventCacheMap = new BoundedMap<string, NEvent>(REPLACEABLE_EVENT_CACHE_MAX)
  private eventCacheMap = new BoundedMap<string, Promise<NEvent | undefined>>(
    EVENT_PROMISE_CACHE_MAX
  )
  private eventDataLoader = new DataLoader<string, NEvent | undefined>(
    (ids) => Promise.all(ids.map((id) => this._fetchEvent(id))),
    { cacheMap: this.eventCacheMap }
  )
  private fetchEventFromBigRelaysDataloader = new DataLoader<string, NEvent | undefined>(
    this.fetchEventsFromBigRelays.bind(this),
    { cache: false, batchScheduleFn: (callback) => setTimeout(callback, 10) }
  )
  private trendingNotesCache: NEvent[] | null = null
  private trendingNotesCacheTime: number = 0
  private trendingNotesPromise: Promise<NEvent[]> | null = null
  private restOfTrendingNotes: Promise<NEvent[]> = Promise.resolve([])
  private relayListMissAt = new BoundedMap<string, number>(REPLACEABLE_EVENT_CACHE_MAX)
  private readonly TRENDING_CACHE_DURATION = 5 * 60 * 1000 // 5 minutes
  private liveStreamCacheMap = new BoundedMap<string, NEvent>(LIVE_STREAM_CACHE_MAX)
  private liveStreamCacheTime = 0
  private liveStreamPrefetchPromise: Promise<NEvent[]> | null = null
  private readonly LIVE_STREAM_CACHE_DURATION = 60 * 1000 // 1 minute

  private userIndex = new FlexSearch.Index({
    tokenize: 'forward'
  })

  constructor() {
    super()
    this.pool = new SmartPool()
    this.pool.trackRelays = true
  }

  public static getInstance(): ClientService {
    if (!ClientService.instance) {
      ClientService.instance = new ClientService()
      ClientService.instance.init()
    }
    return ClientService.instance
  }

  async init() {
    // Reading every saved profile is slow, so let the first feed appear before it starts.
    await whenIdle(4000)

    // Pre-warm memory cache and search index from IndexedDB stored profiles
    await indexedDb.iterateProfileEvents(async (profileEvent) => {
      if (isEventExpired(profileEvent)) return

      // Add to search index
      this.addUsernameToIndex(profileEvent)

      // Pre-warm memory cache for faster profile lookups
      const coordinate = getReplaceableCoordinate(kinds.Metadata, profileEvent.pubkey)
      const existing = this.replaceableEventCacheMap.get(coordinate)
      if (!existing || existing.created_at < profileEvent.created_at) {
        this.replaceableEventCacheMap.set(coordinate, profileEvent)
      }

      // Also prime the dataloader cache
      this.replaceableEventFromBigRelaysDataloader.prime(
        { pubkey: profileEvent.pubkey, kind: kinds.Metadata },
        Promise.resolve(profileEvent)
      )
    })
  }

  /**
   * Set the user's preferred read relays (from NIP-65 mailbox settings).
   * These are used as the first tier when fetching metadata.
   */
  setPreferredReadRelays(relays: string[]) {
    this._preferredReadRelays = relays
  }

  setPreferredWriteRelays(relays: string[]) {
    this._preferredWriteRelays = relays
  }

  /**
   * Set the user's favorite relays (discovery/algo relays).
   * These are used as the second tier when fetching metadata.
   */
  setFavoriteRelays(relays: string[]) {
    this._favoriteRelays = relays
  }

  /**
   * Get the tiered relay URLs for metadata fetching.
   * Order: user's read relays → favorite relays → big relays (primary) → big relays (secondary)
   */
  private getMetadataRelayTiers(): { tier1: string[]; tier2: string[]; tier3: string[] } {
    return getMetadataRelayTiers(this._preferredReadRelays, this._favoriteRelays, BIG_RELAY_URLS)
  }

  getTrackedRelayStates() {
    return this.pool.getTrackedRelayStates().sort((a, b) => {
      if (a.connected !== b.connected) {
        return a.connected ? -1 : 1
      }
      if (a.subscriptionCount !== b.subscriptionCount) {
        return b.subscriptionCount - a.subscriptionCount
      }
      return a.url.localeCompare(b.url)
    })
  }

  async determineTargetRelays(
    event: NEvent,
    { specifiedRelayUrls, additionalRelayUrls }: TPublishOptions = {}
  ) {
    const startedAt = getNowMs()
    if (event.kind === kinds.Report) {
      const targetEventId = event.tags.find(tagNameEquals('e'))?.[1]
      if (targetEventId) {
        return this.getSeenEventRelayUrls(targetEventId)
      }
    }

    let relays: string[]
    if (specifiedRelayUrls?.length) {
      relays = specifiedRelayUrls
    } else {
      const isGiftWrap = event.kind === kinds.GiftWrap
      const _additionalRelayUrls: string[] = additionalRelayUrls ?? []
      const shouldResolveMentionRelays = ![kinds.Contacts, kinds.Mutelist].includes(event.kind)
      const mentionPubkeys: string[] = []
      if (shouldResolveMentionRelays) {
        event.tags.forEach(([tagName, tagValue]) => {
          if (
            ['p', 'P'].includes(tagName) &&
            !!tagValue &&
            isValidPubkey(tagValue) &&
            !mentionPubkeys.includes(tagValue)
          ) {
            mentionPubkeys.push(tagValue)
          }
        })
      }
      if (
        [
          kinds.RelayList,
          ExtendedKind.INBOX_RELAYS,
          kinds.Contacts,
          ExtendedKind.FAVORITE_RELAYS,
          ExtendedKind.BLOSSOM_SERVER_LIST,
          ExtendedKind.RELAY_REVIEW
        ].includes(event.kind)
      ) {
        _additionalRelayUrls.push(...BIG_RELAY_URLS)
      }

      const authorRelayListPromise = isGiftWrap
        ? Promise.resolve<TRelayList | null>(null)
        : event.pubkey === this.pubkey && this._preferredWriteRelays.length > 0
          ? Promise.resolve<TRelayList>({
              write: this._preferredWriteRelays,
              read: this._preferredReadRelays,
              originalRelays: []
            })
          : this.fetchRelayList(event.pubkey)
      const mentionRelayListsPromise =
        mentionPubkeys.length > 0 ? this.fetchRelayLists(mentionPubkeys) : Promise.resolve([])

      const [relayList, mentionRelayLists] = await Promise.all([
        authorRelayListPromise,
        mentionRelayListsPromise
      ])

      mentionRelayLists.forEach((relayList) => {
        _additionalRelayUrls.push(...relayList.read.slice(0, 4))
      })
      relays = Array.from(
        new Set((relayList?.write.slice(0, 10) ?? []).concat(_additionalRelayUrls))
      )
    }

    if (!relays.length) {
      relays.push(...BIG_RELAY_URLS)
    }

    console.debug('[PostPublish]', 'resolved target relays', {
      eventId: event.id,
      kind: event.kind,
      relayCount: relays.length,
      durationMs: roundDurationMs(startedAt),
      usedPreferredWriteRelays:
        event.pubkey === this.pubkey && this._preferredWriteRelays.length > 0
    })

    return relays
  }

  async publishEvent(
    relayUrls: string[],
    event: NEvent,
    options: { minSuccessCount?: number; publishTimeout?: number } = {}
  ) {
    const startedAt = getNowMs()
    const uniqueRelayUrls = Array.from(new Set(relayUrls))
    this.pool.wake(uniqueRelayUrls)
    const requiredSuccessCount = Math.min(
      uniqueRelayUrls.length,
      Math.max(1, options.minSuccessCount ?? Math.ceil(uniqueRelayUrls.length / 3))
    )
    await new Promise<void>((resolve, reject) => {
      let successCount = 0
      let finishedCount = 0
      let isSettled = false
      const errors: { url: string; error: any }[] = []
      const settleRelay = () => {
        if (!isSettled && successCount >= requiredSuccessCount) {
          isSettled = true
          this.emitNewEvent(event)
          console.debug('[PostPublish]', 'publish resolved', {
            eventId: event.id,
            relayCount: uniqueRelayUrls.length,
            successCount,
            requiredSuccessCount,
            durationMs: roundDurationMs(startedAt)
          })
          resolve()
        }
        if (++finishedCount >= uniqueRelayUrls.length) {
          if (isSettled) {
            return
          }
          isSettled = true
          // Relays that are down can't be counted on. What the others took is out in the world.
          if (successCount >= Math.max(1, options.minSuccessCount ?? 1)) {
            this.emitNewEvent(event)
            resolve()
            return
          }
          console.warn('[PostPublish]', 'publish failed', {
            eventId: event.id,
            relayCount: uniqueRelayUrls.length,
            successCount,
            requiredSuccessCount,
            durationMs: roundDurationMs(startedAt),
            errors: errors.map(({ url, error }) => ({
              url,
              message: error instanceof Error ? error.message : String(error)
            }))
          })
          reject(
            new AggregateError(
              errors.map(
                ({ url, error }) =>
                  new Error(`${url}: ${error instanceof Error ? error.message : String(error)}`)
              )
            )
          )
        }
      }
      void Promise.allSettled(
        uniqueRelayUrls.map(async (url) => {
          // eslint-disable-next-line @typescript-eslint/no-this-alias
          const that = this
          // A relay that can't be reached counts as finished too, or publishing would never end.
          const relay = await this.pool.ensureRelay(url).catch((error) => {
            errors.push({ url, error })
            settleRelay()
            return null
          })
          if (!relay) return
          relay.publishTimeout = options.publishTimeout ?? 10_000
          const markRelaySuccess = () => {
            this.trackEventSeenOn(event.id, relay)
            successCount++
            console.debug('[PostPublish]', 'relay accepted event', {
              eventId: event.id,
              relayUrl: url,
              successCount,
              requiredSuccessCount,
              elapsedMs: roundDurationMs(startedAt)
            })
          }

          return relay
            .publish(event)
            .then(() => {
              markRelaySuccess()
            })
            .catch(async (error) => {
              if (
                error instanceof Error &&
                error.message.startsWith('auth-required') &&
                !!that.signer
              ) {
                await relay.auth((authEvt: EventTemplate) => that.signer!.signEvent(authEvt))
                await relay.publish(event)
                markRelaySuccess()
                return
              }

              errors.push({ url, error })
            })
            .catch((error) => {
              errors.push({ url, error })
            })
            .finally(settleRelay)
        })
      )
    })
  }

  emitNewEvent(event: NEvent) {
    this.dispatchEvent(new CustomEvent('newEvent', { detail: event }))
  }

  async signHttpAuth(url: string, method: string, description = '') {
    if (!this.signer) {
      throw new Error('Please login first to sign the event')
    }
    const event = await this.signer?.signEvent({
      content: description,
      kind: kinds.HTTPAuth,
      created_at: dayjs().unix(),
      tags: [
        ['u', url],
        ['method', method]
      ]
    })
    return 'Nostr ' + btoa(JSON.stringify(event))
  }

  private getQueryHost(): ClientQueryHost {
    return {
      pool: this.pool,
      signer: this.signer,
      trackEventSeenOn: this.trackEventSeenOn.bind(this)
    }
  }

  private getTimelineHost(): ClientTimelineHost {
    return {
      ...this.getQueryHost(),
      timelines: this.timelines,
      eventDataLoader: this.eventDataLoader,
      addEventToCache: this.addEventToCache.bind(this),
      prefetchProfilesForEvents: this.prefetchProfilesForEvents.bind(this),
      query: this.query.bind(this),
      subscribe: this.subscribe.bind(this)
    }
  }

  /** =========== Timeline =========== */

  async subscribeTimeline(
    subRequests: { urls: string[]; filter: TSubRequestFilter }[],
    {
      onEvents,
      onNew,
      onClose
    }: {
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
      recentFeedKey?: string
      initialEoseThreshold?: number
    } = {}
  ) {
    return subscribeTimelineHelper(
      this.getTimelineHost(),
      subRequests,
      { onEvents, onNew, onClose },
      { startLogin, needSort, recentFeedKey, initialEoseThreshold }
    )
  }

  async loadMoreTimeline(key: string, until: number, limit: number) {
    return loadMoreTimelineHelper(this.getTimelineHost(), key, until, limit)
  }

  /**
   * Prefetch profiles for all pubkeys in the given events.
   * This ensures profile data is loaded in parallel with notes,
   * reducing the visual lag when rendering note cards.
   *
   * Optimizations:
   * 1. Check in-memory cache first
   * 2. Check IndexedDB cache before hitting relays
   * 3. Only fetch from relays for profiles not in any cache
   */
  private async prefetchProfilesForEvents(events: NEvent[]) {
    await prefetchProfilesForEvents({
      events,
      replaceableEventCacheMap: this.replaceableEventCacheMap,
      replaceableEventFromBigRelaysDataloader: this.replaceableEventFromBigRelaysDataloader
    })
  }

  async prefetchProfiles(pubkeys: string[]) {
    await prefetchProfilesForPubkeys({
      pubkeys,
      replaceableEventCacheMap: this.replaceableEventCacheMap,
      replaceableEventFromBigRelaysDataloader: this.replaceableEventFromBigRelaysDataloader
    })
  }

  /** =========== Event =========== */

  getSeenEventRelays(eventId: string) {
    return Array.from(this.pool.seenOn.get(eventId)?.values() || [])
  }

  getSeenEventRelayUrls(eventId: string) {
    return this.getSeenEventRelays(eventId).map((relay) => relay.url)
  }

  getEventHints(eventId: string) {
    return this.getSeenEventRelayUrls(eventId).filter((url) => !isLocalNetworkUrl(url))
  }

  getEventHint(eventId: string) {
    return this.getSeenEventRelayUrls(eventId).find((url) => !isLocalNetworkUrl(url)) ?? ''
  }

  trackEventSeenOn(eventId: string, relay: AbstractRelay) {
    let set = this.pool.seenOn.get(eventId)
    if (!set) {
      set = new Set()
      this.pool.seenOn.set(eventId, set)
    }
    set.add(relay)
  }

  private async query(
    urls: string[],
    filter: Filter | Filter[],
    onevent?: (evt: NEvent) => void,
    options: { timeoutMs?: number; eoseThreshold?: number; stopAtFirst?: boolean } = {}
  ) {
    return queryEvents(this.getQueryHost(), urls, filter, onevent, options)
  }

  subscribe(
    urls: string[],
    filter: Filter | Filter[],
    {
      onevent,
      oneose,
      onclose,
      startLogin,
      onAllClose
    }: {
      onevent?: (evt: NEvent) => void
      oneose?: (eosed: boolean) => void
      onclose?: (url: string, reason: string) => void
      startLogin?: () => void
      onAllClose?: (reasons: string[]) => void
    }
  ) {
    return subscribeEvents(this.getQueryHost(), urls, filter, {
      onevent,
      oneose,
      onclose,
      startLogin,
      onAllClose
    })
  }

  querySync(relayUrls: string[], filter: Filter) {
    return querySyncEvents(this.getQueryHost(), relayUrls, filter)
  }

  async fetchEvents(
    urls: string[],
    filter: Filter | Filter[],
    {
      onevent,
      cache = false,
      timeoutMs,
      eoseThreshold
    }: {
      onevent?: (evt: NEvent) => void
      cache?: boolean
      timeoutMs?: number
      eoseThreshold?: number
    } = {}
  ) {
    const events = await this.query(defaultRelayUrls(urls), filter, onevent, {
      timeoutMs,
      eoseThreshold
    })
    if (cache) {
      events.forEach((evt) => {
        this.addEventToCache(evt)
      })
    }

    // Prefetch profiles for fetched events
    this.prefetchProfilesForEvents(events)

    return events
  }

  async fetchEvent(id: string): Promise<NEvent | undefined> {
    if (!/^[0-9a-f]{64}$/.test(id)) {
      let eventId: string | undefined
      let coordinate: string | undefined
      const { type, data } = nip19.decode(id)
      switch (type) {
        case 'note':
          eventId = data
          break
        case 'nevent':
          eventId = data.id
          break
        case 'naddr':
          coordinate = getReplaceableCoordinate(data.kind, data.pubkey, data.identifier)
          break
      }
      if (coordinate) {
        const cache = this.replaceableEventCacheMap.get(coordinate)
        if (cache && !isEventExpired(cache)) {
          return cache
        }
        if (cache) this.replaceableEventCacheMap.delete(coordinate)

        const indexedDbCache = await indexedDb.getReplaceableEventByCoordinate(coordinate)
        if (indexedDbCache && !isEventExpired(indexedDbCache)) {
          this.replaceableEventCacheMap.set(coordinate, indexedDbCache)
          return indexedDbCache
        }
      } else if (eventId) {
        const cache = this.eventCacheMap.get(eventId)
        if (cache) {
          const cachedEvent = await cache
          if (cachedEvent && !isEventExpired(cachedEvent)) {
            return cachedEvent
          }
          this.eventCacheMap.delete(eventId)
        }
      }
    }
    return this.eventDataLoader.load(id)
  }

  private findMatchingCachedLiveStreamEvent(id: string) {
    const cachedEvents = this.getCachedLiveStreamEvents(Number.MAX_SAFE_INTEGER)
    if (!cachedEvents.length) return undefined

    if (/^[0-9a-f]{64}$/.test(id)) {
      return cachedEvents.find((event) => event.id === id)
    }

    try {
      const { type, data } = nip19.decode(id)
      if (type === 'nevent') {
        return cachedEvents.find((event) => event.id === data.id)
      }

      if (type === 'naddr' && data.kind === kinds.LiveEvent) {
        return cachedEvents.find((event) => {
          return (
            event.kind === kinds.LiveEvent &&
            event.pubkey === data.pubkey &&
            getLiveStreamTagValue(event, 'd') === data.identifier
          )
        })
      }
    } catch {
      return undefined
    }

    return undefined
  }

  /** What Trending showed last time, straight from this device. */
  async getSavedTrendingNotes() {
    if (this.trendingNotesCache) return filterExpiredEvents(this.trendingNotesCache)

    const saved = await indexedDb.getRecentFeed(TRENDING_FEED_KEY).catch(() => null)
    const events = tidyTrending(filterExpiredEvents(saved ?? []), dayjs().unix())
    events.forEach((event) => this.addEventToCache(event))
    void this.prefetchProfilesForEvents(events)
    return events
  }

  async fetchTrendingNotes(): Promise<NEvent[]> {
    const isFresh = Date.now() - this.trendingNotesCacheTime < this.TRENDING_CACHE_DURATION
    if (this.trendingNotesCache && isFresh) {
      this.trendingNotesCache = filterExpiredEvents(this.trendingNotesCache)
      return this.trendingNotesCache
    }

    this.trendingNotesPromise ??= this.loadTrendingNotes().finally(() => {
      this.trendingNotesPromise = null
    })
    return this.trendingNotesPromise
  }

  private async loadTrendingNotes() {
    // The ranked service knows more, so it gets a short head start when it is up.
    const now = dayjs().unix()
    const ranked = discoveryService
      .fetchTrendingNotes(100)
      .then((events) => tidyTrending(events, now))
      .catch((error) => {
        console.warn('fetchTrendingNotes discovery fallback', error)
        return [] as NEvent[]
      })
    const counted = this.countTrendingNotes(now).catch(() => [] as NEvent[])

    const first = await Promise.race([
      ranked.then((events) => (events.length ? events : counted)),
      counted.then(async (events) => {
        if (!events.length) return ranked
        const grace = new Promise<NEvent[]>((resolve) =>
          setTimeout(() => resolve([]), TRENDING_RANKED_GRACE_MS)
        )
        const better = await Promise.race([ranked, grace])
        return better.length ? better : events
      })
    ])
    const events = filterExpiredEvents(first)
    if (!events.length) return this.getSavedTrendingNotes()

    events.forEach((event) => this.addEventToCache(event))
    void this.prefetchProfilesForEvents(events)
    this.trendingNotesCache = events
    this.trendingNotesCacheTime = Date.now()
    void indexedDb.putRecentFeed(TRENDING_FEED_KEY, events).catch(() => {})
    return events
  }

  /** One slow relay should not hold up what the others have already answered. */
  private queryEachRelay(urls: string[], filter: Filter | Filter[], enough: number) {
    const found = new Map<string, NEvent>()
    const getFound = () => [...found.values()]
    let onEnough: (events: NEvent[]) => void = () => {}
    const first = new Promise<NEvent[]>((resolve) => {
      onEnough = resolve
    })
    const all = Promise.all(
      urls.map((url) =>
        this.query([url], filter, undefined, { timeoutMs: 5000 })
          .catch(() => [] as NEvent[])
          .then((events) => {
            events.forEach((event) => found.set(event.id, event))
            if (found.size >= enough) onEnough(getFound())
          })
      )
    ).then(getFound)
    void all.then(onEnough)
    return { first, all }
  }

  /** What the most different people liked or reposted today, counted on this device. */
  private async countTrendingNotes(now: number) {
    const engagement = this.queryEachRelay(TRENDING_RELAY_URLS, engagementFilters(now), 300)
    const rank = async (events: NEvent[]) => {
      const people = countPeople(events)
      const ids = mostPopular(people, 120)
      if (!ids.length) return []

      const notes = await this.queryEachRelay(
        TRENDING_RELAY_URLS,
        { ids, kinds: [kinds.ShortTextNote, ExtendedKind.PICTURE] },
        Math.ceil(ids.length * 0.6)
      ).first
      const languages = [i18next.language, ...navigator.languages].filter(Boolean)
      return rankTrending(notes, people, { now, languages })
    }

    const first = engagement.first.then(rank)
    this.restOfTrendingNotes = engagement.all.then(rank).catch(() => [])
    return first
  }

  /** The first list comes from the quickest relay. This adds what the slower ones know. */
  async fetchAllTrendingNotes() {
    const shown = await this.fetchTrendingNotes()
    const rest = await this.restOfTrendingNotes
    const events = tidyTrending([...shown, ...rest], dayjs().unix())
    if (events.length > shown.length) void this.saveTrendingNotes(events)
    return events
  }

  /** Cache the ranked candidates. Apply personal filters when the feed is displayed. */
  saveTrendingNotes(events: NEvent[]) {
    this.trendingNotesCache = events
    return indexedDb.putRecentFeed(TRENDING_FEED_KEY, events).catch(() => {})
  }

  /** People whose notes somebody liked or reposted lately. */
  async fetchLikedPeople(pubkey: string) {
    const deeds = await this.queryEachRelay(
      BIG_RELAY_URLS,
      { authors: [pubkey], kinds: [kinds.Reaction, kinds.Repost, kinds.GenericRepost], limit: 400 },
      400
    ).all
    const people = deeds
      .filter((event) => event.content !== '-')
      .map((event) => event.tags.findLast((tag) => tag[0] === 'p')?.[1])
    return [...new Set(people.filter((person): person is string => !!person))]
  }

  /** The latest notes and the profile of people who are judged by how they behave. */
  async loadStrangers(pubkeys: string[]) {
    const size = 8
    const groups = Array.from({ length: Math.ceil(pubkeys.length / size) }, (_, i) =>
      pubkeys.slice(i * size, (i + 1) * size)
    )
    // Relays hold different notes of somebody, so all of them get a moment to answer.
    const enough = new Promise<void>((resolve) => setTimeout(resolve, 3000))
    const notes = groups.map(async (group) => {
      await Promise.all(
        STRANGER_RELAY_URLS.map(async (url) => {
          const filters = group.map((pubkey) => ({
            authors: [pubkey],
            kinds: [kinds.ShortTextNote, ExtendedKind.COMMENT],
            limit: 30
          }))
          strangers.ingest(await this.query([url], filters, undefined, { timeoutMs: 3000 }))
        })
      )
    })
    const profiles = pubkeys.map((pubkey) => this.fetchProfileEvent(pubkey))
    await Promise.race([Promise.allSettled([...notes, ...profiles]), enough])
  }

  getSavedFeed(key: string) {
    return indexedDb.getRecentFeed(key).catch(() => null)
  }

  saveFeed(key: string, events: NEvent[]) {
    return indexedDb.putRecentFeed(key, events).catch(() => {})
  }

  cacheLiveStreamEvents(events: NEvent[]) {
    if (events.length === 0) return

    events.forEach((event) => {
      if (event.kind !== 30311 || isEventExpired(event)) return

      const dTag = event.tags.find((tag) => tag[0] === 'd')?.[1]
      const key = dTag ? `${event.pubkey}:${dTag}` : event.id
      const existing = this.liveStreamCacheMap.get(key)
      if (!existing || event.created_at > existing.created_at) {
        this.liveStreamCacheMap.set(key, event)
      }
    })

    this.liveStreamCacheTime = Date.now()
  }

  getCachedLiveStreamEvents(maxAgeMs = this.LIVE_STREAM_CACHE_DURATION): NEvent[] {
    if (!this.liveStreamCacheMap.size) return []
    if (Date.now() - this.liveStreamCacheTime > maxAgeMs) return []

    const activeEvents: NEvent[] = []
    this.liveStreamCacheMap.forEach((event, key) => {
      if (isEventExpired(event)) {
        this.liveStreamCacheMap.delete(key)
        return
      }
      activeEvents.push(event)
    })

    return activeEvents.sort((a, b) => b.created_at - a.created_at)
  }

  async prefetchLiveStreamEvents({
    relays,
    force = false
  }: {
    relays?: string[]
    force?: boolean
  } = {}) {
    if (!force) {
      const cached = this.getCachedLiveStreamEvents()
      if (cached.length > 0) return cached
    }

    if (this.liveStreamPrefetchPromise) {
      return this.liveStreamPrefetchPromise
    }

    const targetRelays = Array.from(
      new Set(
        (relays && relays.length > 0 ? relays : LIVE_STREAM_RELAYS)
          .map((relay) => normalizeUrl(relay))
          .filter((relay): relay is string => relay.length > 0)
      )
    )
    this.liveStreamPrefetchPromise = this.querySync(targetRelays, {
      kinds: [30311],
      limit: 200
    })
      .then((events) => {
        this.cacheLiveStreamEvents(events)
        return this.getCachedLiveStreamEvents(Number.MAX_SAFE_INTEGER)
      })
      .catch((error) => {
        console.error('prefetchLiveStreamEvents error', error)
        return this.getCachedLiveStreamEvents(Number.MAX_SAFE_INTEGER)
      })
      .finally(() => {
        this.liveStreamPrefetchPromise = null
      })

    return this.liveStreamPrefetchPromise
  }

  addEventToCache(event: NEvent) {
    if (isEventExpired(event)) {
      this.eventCacheMap.delete(event.id)
      return
    }

    strangers.ingest([event])
    this.eventDataLoader.prime(event.id, Promise.resolve(event))
    if (isReplaceableEvent(event.kind)) {
      const coordinate = getReplaceableCoordinateFromEvent(event)
      const cachedEvent = this.replaceableEventCacheMap.get(coordinate)
      if (!cachedEvent || compareEvents(event, cachedEvent) > 0) {
        this.replaceableEventCacheMap.set(coordinate, event)
      }
    }
  }

  private async fetchEventById(relayUrls: string[], id: string): Promise<NEvent | undefined> {
    const event = await this.fetchEventFromBigRelaysDataloader.load(id)
    if (event) {
      return event
    }

    const fallbackEvent = await this.tryHarderToFetchEvent(relayUrls, { ids: [id], limit: 1 }, true)
    if (fallbackEvent) {
      return fallbackEvent
    }

    if (relayUrls.length === 0) {
      return this.tryHarderToFetchEvent(LIVE_STREAM_RELAYS, { ids: [id], limit: 1 }, true)
    }

    return undefined
  }

  private async _fetchEvent(id: string): Promise<NEvent | undefined> {
    let filter: Filter | undefined
    let relays: string[] = []
    let author: string | undefined
    let isLiveStreamPointer = false
    if (/^[0-9a-f]{64}$/.test(id)) {
      filter = { ids: [id] }
    } else {
      const { type, data } = nip19.decode(id)
      switch (type) {
        case 'note':
          filter = { ids: [data] }
          break
        case 'nevent':
          filter = { ids: [data.id] }
          if (data.relays) relays = data.relays
          if (data.author) author = data.author
          if (data.kind === kinds.LiveEvent) {
            isLiveStreamPointer = true
            relays = Array.from(new Set([...(relays ?? []), ...LIVE_STREAM_RELAYS]))
          }
          break
        case 'naddr':
          filter = {
            authors: [data.pubkey],
            kinds: [data.kind],
            limit: 1
          }
          author = data.pubkey
          if (data.identifier) {
            filter['#d'] = [data.identifier]
          }
          if (data.relays) relays = data.relays
          if (data.kind === kinds.LiveEvent) {
            isLiveStreamPointer = true
            relays = Array.from(new Set([...(relays ?? []), ...LIVE_STREAM_RELAYS]))
          }
      }
    }
    if (!filter) {
      throw new Error('Invalid id')
    }

    let event: NEvent | undefined
    if (filter.ids?.length) {
      event = await this.fetchEventById(relays, filter.ids[0])
    } else {
      // For addressable events (naddr), try big relays first
      event = await this.tryHarderToFetchEvent(relays.length ? relays : BIG_RELAY_URLS, filter)
    }

    if (!event && author) {
      const relayList = await this.fetchRelayList(author)
      event = await this.tryHarderToFetchEvent(relayList.write.slice(0, 5), filter, true)
    }

    if (!event && isLiveStreamPointer) {
      event = this.findMatchingCachedLiveStreamEvent(id)
    }

    if (!event && isLiveStreamPointer) {
      const liveRelays = Array.from(new Set([...(relays ?? []), ...LIVE_STREAM_RELAYS]))
      const liveEvents = await this.prefetchLiveStreamEvents({ relays: liveRelays, force: true })
      event = liveEvents.find((liveEvent) => {
        if (/^[0-9a-f]{64}$/.test(id)) {
          return liveEvent.id === id
        }

        try {
          const { type, data } = nip19.decode(id)
          if (type === 'nevent') {
            return liveEvent.id === data.id
          }

          if (type === 'naddr') {
            return (
              liveEvent.kind === kinds.LiveEvent &&
              liveEvent.pubkey === data.pubkey &&
              getLiveStreamTagValue(liveEvent, 'd') === data.identifier
            )
          }
        } catch {
          return false
        }

        return false
      })
    }

    if (event && isEventExpired(event)) {
      return undefined
    }

    if (event && event.id !== id) {
      this.addEventToCache(event)
    }

    return event
  }

  private async tryHarderToFetchEvent(
    relayUrls: string[],
    filter: Filter,
    alreadyFetchedFromBigRelays = false
  ) {
    if (!relayUrls.length && filter.authors?.length) {
      const relayList = await this.fetchRelayList(filter.authors[0])
      relayUrls = alreadyFetchedFromBigRelays
        ? relayList.write.filter((url) => !BIG_RELAY_URLS.includes(url)).slice(0, 4)
        : relayList.write.slice(0, 4)
    } else if (!relayUrls.length && !alreadyFetchedFromBigRelays) {
      relayUrls = BIG_RELAY_URLS
    }
    if (!relayUrls.length) return

    const events = await this.query(relayUrls, filter, undefined, {
      timeoutMs: NOTE_LOOKUP_TIMEOUT_MS,
      // One particular note: the first relay that has it settles it.
      stopAtFirst: !!filter.ids
    })
    return events.sort((a, b) => b.created_at - a.created_at)[0]
  }

  /** A note is the same wherever it is found, so there is no need to wait for the other relays. */
  private async fetchEventsFromBigRelays(ids: readonly string[]) {
    const missing = new Set(ids)
    const found = new Map<string, NEvent>()
    await new Promise<void>((resolve) => {
      let sub: { close: () => void } | null = null
      let done = false
      const finish = () => {
        if (done) return
        done = true
        clearTimeout(timeout)
        sub?.close()
        resolve()
      }
      const timeout = setTimeout(finish, NOTE_LOOKUP_TIMEOUT_MS)
      sub = this.subscribe(
        BIG_RELAY_URLS,
        { ids: Array.from(missing), limit: missing.size },
        {
          onevent: (event) => {
            found.set(event.id, event)
            missing.delete(event.id)
            if (!missing.size) finish()
          },
          oneose: (eosed) => {
            if (eosed) finish()
          },
          onAllClose: finish
        }
      )
      if (done) sub.close()
    })

    return ids.map((id) => found.get(id))
  }

  /** =========== Following favorite relays =========== */

  private followingFavoriteRelaysCache = new LRUCache<string, Promise<[string, string[]][]>>({
    max: 10,
    fetchMethod: this._fetchFollowingFavoriteRelays.bind(this)
  })

  async fetchFollowingFavoriteRelays(pubkey: string) {
    return this.followingFavoriteRelaysCache.fetch(pubkey)
  }

  private async _fetchFollowingFavoriteRelays(pubkey: string) {
    const fetchNewData = async () => {
      const followings = await this.fetchFollowings(pubkey)
      const subRequests = await this.buildAuthorOutboxSubRequests(followings, {
        filter: {
          kinds: [ExtendedKind.FAVORITE_RELAYS, kinds.Relaysets],
          limit: 1000
        }
      })
      const events = (
        await Promise.all(
          subRequests.map((subRequest) => this.fetchEvents(subRequest.urls, subRequest.filter))
        )
      ).flat()
      const alreadyExistsFavoriteRelaysPubkeySet = new Set<string>()
      const alreadyExistsRelaySetsPubkeySet = new Set<string>()
      const uniqueEvents: NEvent[] = []
      events
        .sort((a, b) => b.created_at - a.created_at)
        .forEach((event) => {
          if (event.kind === ExtendedKind.FAVORITE_RELAYS) {
            if (alreadyExistsFavoriteRelaysPubkeySet.has(event.pubkey)) return
            alreadyExistsFavoriteRelaysPubkeySet.add(event.pubkey)
          } else if (event.kind === kinds.Relaysets) {
            if (alreadyExistsRelaySetsPubkeySet.has(event.pubkey)) return
            alreadyExistsRelaySetsPubkeySet.add(event.pubkey)
          } else {
            return
          }
          uniqueEvents.push(event)
        })

      const relayMap = new Map<string, Set<string>>()
      uniqueEvents.forEach((event) => {
        event.tags.forEach(([tagName, tagValue]) => {
          if (tagName === 'relay' && tagValue && isWebsocketUrl(tagValue)) {
            const url = normalizeUrl(tagValue)
            relayMap.set(url, (relayMap.get(url) || new Set()).add(event.pubkey))
          }
        })
      })
      const relayMapEntries = Array.from(relayMap.entries())
        .sort((a, b) => b[1].size - a[1].size)
        .map(([url, pubkeys]) => [url, Array.from(pubkeys)]) as [string, string[]][]

      indexedDb.putFollowingFavoriteRelays(pubkey, relayMapEntries)
      return relayMapEntries
    }

    const cached = await indexedDb.getFollowingFavoriteRelays(pubkey)
    if (cached) {
      fetchNewData()
      return cached
    }
    return fetchNewData()
  }

  /** =========== Followings =========== */

  async initUserIndexFromFollowings(pubkey: string, signal: AbortSignal) {
    const followings = await this.fetchFollowings(pubkey)
    for (let i = 0; i * 20 < followings.length; i++) {
      if (signal.aborted) return
      await Promise.all(
        followings.slice(i * 20, (i + 1) * 20).map((pubkey) => this.fetchProfileEvent(pubkey))
      )
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }

  /** =========== Profile =========== */

  async searchProfiles(relayUrls: string[], filter: Filter): Promise<TProfile[]> {
    const events = await this.query(relayUrls, {
      ...filter,
      kinds: [kinds.Metadata]
    })

    const profileEvents = events.sort((a, b) => b.created_at - a.created_at)
    await Promise.allSettled(profileEvents.map((profile) => this.addUsernameToIndex(profile)))
    profileEvents.forEach((profile) => this.updateProfileEventCache(profile))
    return profileEvents.map((profileEvent) => getProfileFromEvent(profileEvent))
  }

  async searchNpubsFromLocal(query: string, limit: number = 100) {
    const result = await this.userIndex.searchAsync(query, { limit })
    return result.map((pubkey) => pubkeyToNpub(pubkey as string)).filter(Boolean) as string[]
  }

  async searchProfilesFromLocal(query: string, limit: number = 100) {
    const npubs = await this.searchNpubsFromLocal(query, limit)
    const profiles = await Promise.all(npubs.map((npub) => this.fetchProfile(npub)))
    return profiles.filter((profile) => !!profile) as TProfile[]
  }

  private async addUsernameToIndex(profileEvent: NEvent) {
    try {
      const profileObj = JSON.parse(profileEvent.content)
      const text = [profileObj.display_name?.trim() ?? '', profileObj.name?.trim() ?? ''].join(' ')
      if (!text) return

      await this.userIndex.addAsync(profileEvent.pubkey, text)
    } catch {
      return
    }
  }

  async fetchProfileEvent(id: string, skipCache: boolean = false): Promise<NEvent | undefined> {
    let pubkey: string | undefined
    let relays: string[] = []
    if (/^[0-9a-f]{64}$/.test(id)) {
      pubkey = id
    } else {
      const { data, type } = nip19.decode(id)
      switch (type) {
        case 'npub':
          pubkey = data
          break
        case 'nprofile':
          pubkey = data.pubkey
          if (data.relays) relays = data.relays
          break
      }
    }

    if (!pubkey) {
      throw new Error('Invalid id')
    }
    if (!skipCache) {
      const localProfile = await indexedDb.getReplaceableEvent(pubkey, kinds.Metadata)
      if (localProfile) {
        return localProfile
      }
    }
    const profileFromBigRelays = await this.replaceableEventFromBigRelaysDataloader.load({
      pubkey,
      kind: kinds.Metadata
    })
    if (profileFromBigRelays) {
      this.addUsernameToIndex(profileFromBigRelays)
      return profileFromBigRelays
    }

    if (!relays.length) {
      return undefined
    }

    const profileEvent = await this.tryHarderToFetchEvent(
      relays,
      {
        authors: [pubkey],
        kinds: [kinds.Metadata],
        limit: 1
      },
      true
    )

    if (profileEvent) {
      this.addUsernameToIndex(profileEvent)
      indexedDb.putReplaceableEvent(profileEvent)
    }

    return profileEvent
  }

  async fetchProfile(id: string, skipCache: boolean = false): Promise<TProfile | undefined> {
    const profileEvent = await this.fetchProfileEvent(id, skipCache)
    if (profileEvent) {
      return getProfileFromEvent(profileEvent)
    }

    try {
      const pubkey = userIdToPubkey(id)
      return { pubkey, npub: pubkeyToNpub(pubkey) ?? '', username: formatPubkey(pubkey) }
    } catch {
      return undefined
    }
  }

  async updateProfileEventCache(event: NEvent) {
    this.showProfile(event)
    await this.updateReplaceableEventFromBigRelaysCache(event)
  }

  getCachedProfileEvent(pubkey: string) {
    return this.replaceableEventCacheMap.get(getReplaceableCoordinate(kinds.Metadata, pubkey))
  }

  getCachedProfile(pubkey: string): TProfile | null {
    const coordinate = getReplaceableCoordinate(kinds.Metadata, pubkey)
    const profileEvent = this.replaceableEventCacheMap.get(coordinate)
    if (profileEvent) {
      return getProfileFromEvent(profileEvent)
    }
    return null
  }

  private getDefaultOutboxRelayList(): TRelayList {
    return {
      write: BIG_RELAY_URLS,
      read: BIG_RELAY_URLS,
      originalRelays: []
    }
  }

  private normalizeRelayUrls(relayUrls: readonly string[]) {
    const normalizedRelayUrls: string[] = []

    relayUrls.forEach((relayUrl) => {
      const normalizedRelayUrl = normalizeUrl(relayUrl)
      if (!normalizedRelayUrl || normalizedRelayUrls.includes(normalizedRelayUrl)) {
        return
      }
      normalizedRelayUrls.push(normalizedRelayUrl)
    })

    return normalizedRelayUrls
  }

  private buildOutboxDiscoveryRelayUrls(
    pubkeys: readonly string[],
    relayHintsByPubkey?: Map<string, string[]>
  ) {
    const relayScoreMap = new Map<string, number>()

    const addRelayUrls = (
      relayUrls: readonly string[],
      baseScore: number,
      limit = relayUrls.length
    ) => {
      this.normalizeRelayUrls(relayUrls)
        .slice(0, limit)
        .forEach((relayUrl, index) => {
          relayScoreMap.set(
            relayUrl,
            (relayScoreMap.get(relayUrl) ?? 0) + Math.max(1, baseScore - index)
          )
        })
    }

    pubkeys.forEach((pubkey) => {
      addRelayUrls(relayHintsByPubkey?.get(pubkey) ?? [], 320, 4)
    })

    addRelayUrls(this._preferredReadRelays, 220, 6)
    addRelayUrls(this._favoriteRelays, 180, 6)
    addRelayUrls(this.pool.getTrackedRelayUrls(), 140, 8)
    addRelayUrls(BIG_RELAY_URLS, 100, BIG_RELAY_URLS.length)

    return Array.from(relayScoreMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([relayUrl]) => relayUrl)
      .slice(0, OUTBOX_DISCOVERY_RELAY_LIMIT)
  }

  private async fetchRelayListLookupResults(
    pubkeys: string[],
    {
      refresh = false,
      cachedOnly = false,
      relayHintsByPubkey,
      relayListOnly = false
    }: TRelayListLookupOptions = {}
  ) {
    const uniquePubkeys = Array.from(
      new Set(pubkeys.filter((pubkey) => !!pubkey && isValidPubkey(pubkey)))
    )
    const relayListEventMap = new Map<string, NEvent>()
    const contactEventMap = new Map<string, NEvent>()

    if (uniquePubkeys.length === 0) {
      return { pubkeys: [], relayLists: [], relayListEvents: [] }
    }

    const upsertLatestEvent = (target: Map<string, NEvent>, event: NEvent) => {
      const existing = target.get(event.pubkey)
      if (!existing || existing.created_at < event.created_at) {
        target.set(event.pubkey, event)
      }
    }

    const storedRelayListEvents = await indexedDb.getManyReplaceableEvents(
      uniquePubkeys,
      kinds.RelayList
    )
    storedRelayListEvents.forEach((event) => {
      if (event) {
        relayListEventMap.set(event.pubkey, event)
      }
    })

    const pubkeysMissingRelayList = uniquePubkeys.filter((pubkey) => !relayListEventMap.has(pubkey))
    if (pubkeysMissingRelayList.length > 0) {
      const storedContactEvents = await indexedDb.getManyReplaceableEvents(
        pubkeysMissingRelayList,
        kinds.Contacts
      )
      storedContactEvents.forEach((event) => {
        if (event) {
          contactEventMap.set(event.pubkey, event)
        }
      })
    }

    const now = Date.now()
    const pubkeysToRefresh = cachedOnly
      ? []
      : refresh
        ? uniquePubkeys
        : uniquePubkeys.filter(
            (pubkey) =>
              !relayListEventMap.has(pubkey) &&
              now - (this.relayListMissAt.get(pubkey) ?? 0) > OUTBOX_MISS_TTL_MS
          )
    const fetchedEvents: NEvent[] = []

    if (pubkeysToRefresh.length > 0) {
      const discoveryRelayUrls = this.buildOutboxDiscoveryRelayUrls(
        pubkeysToRefresh,
        relayHintsByPubkey
      )

      if (discoveryRelayUrls.length > 0) {
        const events = await this.query(
          discoveryRelayUrls,
          {
            authors: pubkeysToRefresh,
            kinds: relayListOnly ? [kinds.RelayList] : [kinds.RelayList, kinds.Contacts]
          },
          undefined,
          {
            timeoutMs: OUTBOX_DISCOVERY_TIMEOUT_MS,
            eoseThreshold: OUTBOX_DISCOVERY_EOSE_THRESHOLD
          }
        ).catch(() => [])

        fetchedEvents.push(...events)
        events.forEach((event) => {
          if (event.kind === kinds.RelayList) {
            upsertLatestEvent(relayListEventMap, event)
            return
          }

          if (event.kind === kinds.Contacts) {
            upsertLatestEvent(contactEventMap, event)
          }
        })
      }
    }

    // Only trust "they have none" when relays answered at all and were asked about both kinds.
    if (fetchedEvents.length > 0 && !relayListOnly) {
      pubkeysToRefresh.forEach((pubkey) => {
        if (!relayListEventMap.has(pubkey)) this.relayListMissAt.set(pubkey, now)
      })
    }

    // Only what just arrived needs saving; the rest came from this database.
    const fetchedIds = new Set(fetchedEvents.map((event) => event.id))
    await Promise.allSettled([
      ...Array.from(relayListEventMap.values())
        .filter((event) => fetchedIds.has(event.id))
        .map((event) => indexedDb.putReplaceableEvent(event)),
      ...Array.from(contactEventMap.entries())
        .filter(([pubkey, event]) => !relayListEventMap.has(pubkey) && fetchedIds.has(event.id))
        .map(([, event]) => indexedDb.putReplaceableEvent(event))
    ])

    return {
      pubkeys: uniquePubkeys,
      relayLists: uniquePubkeys.map((pubkey) => {
        const relayListEvent = relayListEventMap.get(pubkey)
        if (relayListEvent) {
          return getRelayListFromEvent(relayListEvent)
        }

        const contactEvent = contactEventMap.get(pubkey)
        if (contactEvent) {
          return getRelayListFromContactListEvent(contactEvent)
        }

        return this.getDefaultOutboxRelayList()
      }),
      relayListEvents: uniquePubkeys.map((pubkey) => relayListEventMap.get(pubkey) ?? null)
    }
  }

  async ensureAuthorRelayLists(
    pubkeys: string[],
    options: TRelayListLookupOptions = {}
  ): Promise<TRelayList[]> {
    const { relayLists } = await this.fetchRelayListLookupResults(pubkeys, options)
    return relayLists
  }

  async resolveAuthorOutboxRelayUrls(
    pubkeys: string[],
    {
      authorRelayLimit = OUTBOX_AUTHOR_RELAY_LIMIT,
      maxRelayCount = OUTBOX_DISCOVERY_RELAY_LIMIT,
      relayHintsByPubkey,
      cachedOnly
    }: TAuthorRelayResolutionOptions = {}
  ) {
    const uniquePubkeys = Array.from(
      new Set(pubkeys.filter((pubkey) => !!pubkey && isValidPubkey(pubkey)))
    )
    if (uniquePubkeys.length === 0) {
      return BIG_RELAY_URLS
    }

    const relayLists = await this.ensureAuthorRelayLists(uniquePubkeys, {
      relayHintsByPubkey,
      cachedOnly
    })
    const relayScoreMap = new Map<string, number>()

    const addRelayUrls = (
      relayUrls: readonly string[],
      baseScore: number,
      limit = relayUrls.length
    ) => {
      this.normalizeRelayUrls(relayUrls)
        .slice(0, limit)
        .forEach((relayUrl, index) => {
          relayScoreMap.set(
            relayUrl,
            (relayScoreMap.get(relayUrl) ?? 0) + Math.max(1, baseScore - index)
          )
        })
    }

    uniquePubkeys.forEach((pubkey, index) => {
      addRelayUrls(relayHintsByPubkey?.get(pubkey) ?? [], 260, 4)
      addRelayUrls(relayLists[index]?.write ?? [], 200, authorRelayLimit)
    })

    const relayUrls = Array.from(relayScoreMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([relayUrl]) => relayUrl)
      .slice(0, maxRelayCount)

    return relayUrls.length > 0 ? relayUrls : BIG_RELAY_URLS
  }

  async buildAuthorOutboxSubRequests(
    pubkeys: string[],
    {
      authorRelayLimit = OUTBOX_AUTHOR_RELAY_LIMIT,
      relayHintsByPubkey,
      cachedOnly,
      filter = {}
    }: TAuthorRelayResolutionOptions & { filter?: Omit<Filter, 'authors'> } = {}
  ): Promise<TFeedSubRequest[]> {
    const uniquePubkeys = Array.from(
      new Set(pubkeys.filter((pubkey) => !!pubkey && isValidPubkey(pubkey)))
    )
    if (uniquePubkeys.length === 0) {
      return []
    }

    if (isSafari()) {
      const urls = await this.resolveAuthorOutboxRelayUrls(uniquePubkeys, {
        authorRelayLimit: 2,
        maxRelayCount: OUTBOX_SAFARI_RELAY_LIMIT,
        relayHintsByPubkey,
        cachedOnly
      })
      return [{ urls, filter: { ...filter, authors: uniquePubkeys } }]
    }

    const relayLists = await this.ensureAuthorRelayLists(uniquePubkeys, {
      relayHintsByPubkey,
      cachedOnly
    })
    const group: Record<string, Set<string>> = {}
    relayLists.forEach((relayList, index) => {
      relayList.write.slice(0, authorRelayLimit).forEach((relayUrl) => {
        if (!group[relayUrl]) {
          group[relayUrl] = new Set()
        }
        group[relayUrl].add(uniquePubkeys[index])
      })
    })

    return pickOutboxRelays(group, OUTBOX_MAIN_RELAY_LIMIT).map(([relayUrl, authors]) => ({
      urls: [relayUrl],
      filter: { ...filter, authors }
    }))
  }

  /** =========== Relay list =========== */

  async fetchRelayListEvent(pubkey: string, options: TRelayListLookupOptions = {}) {
    const { relayListEvents } = await this.fetchRelayListLookupResults([pubkey], options)
    return relayListEvents[0] ?? null
  }

  async fetchInboxRelayListEvent(pubkey: string) {
    const [relayEvent] = await this.fetchReplaceableEventsFromBigRelays(
      [pubkey],
      ExtendedKind.INBOX_RELAYS
    )
    return relayEvent ?? null
  }

  async fetchRelayList(pubkey: string, options: TRelayListLookupOptions = {}): Promise<TRelayList> {
    const [relayList] = await this.fetchRelayLists([pubkey], options)
    return relayList
  }

  async fetchInboxRelayList(
    pubkey: string,
    options: { refreshIfEmpty?: boolean } = {}
  ): Promise<string[]> {
    const [relayList] = await this.fetchInboxRelayLists([pubkey])
    if (relayList.length > 0 || !options.refreshIfEmpty) {
      return relayList
    }

    const refreshedRelayEvent = await this.refreshInboxRelayListEvent(pubkey)
    if (!refreshedRelayEvent) {
      return []
    }

    return getInboxRelayUrlsFromEvent(refreshedRelayEvent)
  }

  async refreshInboxRelayListEvent(pubkey: string): Promise<NEvent | null> {
    await this.forceUpdateInboxRelayListEvent(pubkey)

    const refreshedRelayEvent = await indexedDb.getReplaceableEvent(
      pubkey,
      ExtendedKind.INBOX_RELAYS
    )
    if (refreshedRelayEvent) {
      await this.updateInboxRelayListCache(refreshedRelayEvent)
      return refreshedRelayEvent
    }

    const relayList = await this.fetchRelayList(pubkey).catch(() => null)
    const relayUrls = relayList
      ? Array.from(new Set(relayList.read.concat(relayList.write))).slice(0, 8)
      : []

    if (relayUrls.length === 0) {
      return null
    }

    const relayEvents = await this.query(relayUrls, {
      authors: [pubkey],
      kinds: [ExtendedKind.INBOX_RELAYS]
    }).catch(() => [])

    const latestRelayEvent = getLatestEvent(relayEvents) ?? null
    if (latestRelayEvent) {
      await this.updateInboxRelayListCache(latestRelayEvent)
    }

    return latestRelayEvent
  }

  async fetchRelayLists(
    pubkeys: string[],
    options: TRelayListLookupOptions = {}
  ): Promise<TRelayList[]> {
    return this.ensureAuthorRelayLists(pubkeys, options)
  }

  async fetchInboxRelayLists(pubkeys: string[]): Promise<string[][]> {
    const relayEvents = await this.fetchReplaceableEventsFromBigRelays(
      pubkeys,
      ExtendedKind.INBOX_RELAYS
    )

    return relayEvents.map((event) => getInboxRelayUrlsFromEvent(event))
  }

  async forceUpdateRelayListEvent(pubkey: string) {
    await this.fetchRelayListEvent(pubkey, { refresh: true })
  }

  async forceUpdateInboxRelayListEvent(pubkey: string) {
    await this.replaceableEventBatchLoadFn([{ pubkey, kind: ExtendedKind.INBOX_RELAYS }])
  }

  async updateRelayListCache(event: NEvent) {
    await this.updateReplaceableEventFromBigRelaysCache(event)
    this.replaceableEventCacheMap.set(getReplaceableCoordinate(event.kind, event.pubkey), event)
  }

  async updateInboxRelayListCache(event: NEvent) {
    await this.updateReplaceableEventFromBigRelaysCache(event)
  }

  /** =========== Replaceable event from big relays dataloader =========== */

  private profileArrivals = new ProfileArrivals()

  private replaceableEventFromBigRelaysDataloader = new DataLoader<
    { pubkey: string; kind: number },
    NEvent | null,
    string
  >(this.replaceableEventFromBigRelaysBatchLoadFn.bind(this), {
    batchScheduleFn: (callback) => setTimeout(callback, 50), // Increased from 10ms to batch more requests
    maxBatchSize: 500,
    cacheKeyFn: ({ pubkey, kind }) => `${pubkey}:${kind}`
  })

  private async replaceableEventFromBigRelaysBatchLoadFn(
    params: readonly { pubkey: string; kind: number }[]
  ) {
    const groups = new Map<number, string[]>()
    params.forEach(({ pubkey, kind }) => {
      if (!groups.has(kind)) {
        groups.set(kind, [])
      }
      groups.get(kind)!.push(pubkey)
    })

    const eventsMap = new Map<string, NEvent>()
    const { tier1, tier2, tier3 } = this.getMetadataRelayTiers()

    // Tiered relay fetching: read relays → favorites → big relays
    await Promise.allSettled(
      Array.from(groups.entries()).map(async ([kind, pubkeys]) => {
        if (kind === kinds.Metadata) {
          const profiles = await this.fetchProfilesFromRelays(pubkeys, [
            ...tier1,
            ...tier2,
            ...tier3
          ])
          profiles.forEach((event) => eventsMap.set(`${event.pubkey}:${kind}`, event))
          return
        }

        let remainingPubkeys = [...pubkeys]

        // Helper to process events from a tier
        const processEvents = (events: NEvent[]) => {
          const foundPubkeys = new Set<string>()
          for (const event of events) {
            const key = `${event.pubkey}:${event.kind}`
            const existing = eventsMap.get(key)
            if (!existing || existing.created_at < event.created_at) {
              eventsMap.set(key, event)
              foundPubkeys.add(event.pubkey)
            }
          }
          return foundPubkeys
        }

        // Tier 1: User's read relays (highest priority)
        if (tier1.length > 0 && remainingPubkeys.length > 0) {
          const tier1Events = await this.query(tier1, {
            authors: remainingPubkeys,
            kinds: [kind]
          })
          const foundInTier1 = processEvents(tier1Events)
          remainingPubkeys = remainingPubkeys.filter((p) => !foundInTier1.has(p))
        }

        // Tier 2: Favorite relays
        if (tier2.length > 0 && remainingPubkeys.length > 0) {
          const tier2Events = await this.query(tier2, {
            authors: remainingPubkeys,
            kinds: [kind]
          })
          const foundInTier2 = processEvents(tier2Events)
          remainingPubkeys = remainingPubkeys.filter((p) => !foundInTier2.has(p))
        }

        // Tier 3: Big relays as final fallback
        if (tier3.length > 0 && remainingPubkeys.length > 0) {
          const tier3Events = await this.query(tier3, {
            authors: remainingPubkeys,
            kinds: [kind]
          })
          processEvents(tier3Events)
        }
      })
    )

    return params.map(({ pubkey, kind }) => {
      const key = `${pubkey}:${kind}`
      const event = eventsMap.get(key)
      if (event) {
        indexedDb.putReplaceableEvent(event)
        return event
      } else if (kind === kinds.Metadata) {
        // More often a busy relay than a person without a name, so this is not remembered.
        this.retryProfileLater(pubkey)
        return null
      } else {
        indexedDb.putNullReplaceableEvent(pubkey, kind)
        return null
      }
    })
  }

  /** Asks every likely relay together. Names appear as they arrive; the newest version wins. */
  private async fetchProfilesFromRelays(pubkeys: string[], relays: string[]) {
    const wanted = new Set(pubkeys)
    const found = new Map<string, NEvent>()
    await this.query(
      this.normalizeRelayUrls([...relays, ...DEFAULT_READ_RELAY_URLS]),
      { authors: pubkeys, kinds: [kinds.Metadata] },
      (event) => {
        if (!wanted.has(event.pubkey) || !isNewerProfile(event, found.get(event.pubkey))) return
        found.set(event.pubkey, event)
        this.showProfile(event)
      },
      { timeoutMs: METADATA_QUERY_TIMEOUT_MS }
    )
    return found
  }

  private showProfile(event: NEvent) {
    const coordinate = getReplaceableCoordinate(kinds.Metadata, event.pubkey)
    if (!isNewerProfile(event, this.replaceableEventCacheMap.get(coordinate))) return
    this.replaceableEventCacheMap.set(coordinate, event)
    this.profileArrivals.announce(event)
  }

  private profileRetries = new Map<string, number>()

  private retryProfileLater(pubkey: string) {
    const attempt = this.profileRetries.get(pubkey) ?? 0
    const delay = PROFILE_RETRY_DELAYS_MS[attempt]
    if (delay === undefined) return
    this.profileRetries.set(pubkey, attempt + 1)
    setTimeout(() => {
      const key = { pubkey, kind: kinds.Metadata }
      this.replaceableEventFromBigRelaysDataloader.clear(key)
      void this.replaceableEventFromBigRelaysDataloader.load(key).catch(() => {})
    }, delay)
  }

  /** Calls back when this person's profile arrives or changes. */
  onProfile(pubkey: string, listener: (profile: TProfile) => void) {
    return this.profileArrivals.subscribe(pubkey, (event) => listener(getProfileFromEvent(event)))
  }

  private async fetchReplaceableEventsFromBigRelays(pubkeys: string[], kind: number) {
    const events = await indexedDb.getManyReplaceableEvents(pubkeys, kind)
    const nonExistingPubkeyIndexMap = new Map<string, number>()
    pubkeys.forEach((pubkey, i) => {
      if (events[i] === undefined) {
        nonExistingPubkeyIndexMap.set(pubkey, i)
      }
    })
    const newEvents = await this.replaceableEventFromBigRelaysDataloader.loadMany(
      Array.from(nonExistingPubkeyIndexMap.keys()).map((pubkey) => ({ pubkey, kind }))
    )
    newEvents.forEach((event) => {
      if (event && !(event instanceof Error)) {
        const index = nonExistingPubkeyIndexMap.get(event.pubkey)
        if (index !== undefined) {
          events[index] = event
        }
      }
    })

    return events
  }

  private async updateReplaceableEventFromBigRelaysCache(event: NEvent) {
    this.replaceableEventFromBigRelaysDataloader.clear({ pubkey: event.pubkey, kind: event.kind })
    this.replaceableEventFromBigRelaysDataloader.prime(
      { pubkey: event.pubkey, kind: event.kind },
      Promise.resolve(event)
    )
    await indexedDb.putReplaceableEvent(event)
  }

  /** =========== Replaceable event dataloader =========== */

  private replaceableEventDataLoader = new DataLoader<
    { pubkey: string; kind: number; d?: string },
    NEvent | null,
    string
  >(this.replaceableEventBatchLoadFn.bind(this), {
    cacheKeyFn: ({ pubkey, kind, d }) => `${kind}:${pubkey}:${d ?? ''}`
  })

  private async replaceableEventBatchLoadFn(
    params: readonly { pubkey: string; kind: number; d?: string }[]
  ) {
    const groups = new Map<string, { kind: number; d?: string }[]>()
    params.forEach(({ pubkey, kind, d }) => {
      if (!groups.has(pubkey)) {
        groups.set(pubkey, [])
      }
      groups.get(pubkey)!.push({ kind: kind, d })
    })

    const eventMap = new Map<string, NEvent | null>()
    await Promise.allSettled(
      Array.from(groups.entries()).map(async ([pubkey, _params]) => {
        const groupByKind = new Map<number, string[]>()
        _params.forEach(({ kind, d }) => {
          if (!groupByKind.has(kind)) {
            groupByKind.set(kind, [])
          }
          if (d) {
            groupByKind.get(kind)!.push(d)
          }
        })
        const filters = Array.from(groupByKind.entries()).map(
          ([kind, dList]) =>
            (dList.length > 0
              ? {
                  authors: [pubkey],
                  kinds: [kind],
                  '#d': dList
                }
              : { authors: [pubkey], kinds: [kind] }) as Filter
        )
        const relayUrls = await this.resolveAuthorOutboxRelayUrls([pubkey], {
          authorRelayLimit: 6,
          maxRelayCount: 8
        })
        const events = await this.query(relayUrls, filters)

        for (const event of events) {
          const key = getReplaceableCoordinateFromEvent(event)
          const existing = eventMap.get(key)
          if (!existing || existing.created_at < event.created_at) {
            eventMap.set(key, event)
          }
        }
      })
    )

    return Promise.all(
      params.map(async ({ pubkey, kind, d }) => {
        const key = `${kind}:${pubkey}:${d ?? ''}`
        const event = eventMap.get(key)
        if (kind === kinds.Pinlist) return event ?? null

        if (event) {
          await indexedDb.putReplaceableEvent(event)
          return event
        }

        const storedEvent = await indexedDb.getReplaceableEvent(pubkey, kind, d)
        if (storedEvent) {
          return storedEvent
        }

        await indexedDb.putNullReplaceableEvent(pubkey, kind, d)
        return null
      })
    )
  }

  private async fetchReplaceableEvent(
    pubkey: string,
    kind: number,
    d?: string,
    { refresh = false }: { refresh?: boolean } = {}
  ) {
    if (!refresh) {
      const storedEvent = await indexedDb.getReplaceableEvent(pubkey, kind, d)
      if (storedEvent !== undefined) {
        return storedEvent
      }
    } else {
      this.replaceableEventDataLoader.clear({ pubkey, kind, d })
    }

    return await this.replaceableEventDataLoader.load({ pubkey, kind, d })
  }

  private async updateReplaceableEventCache(event: NEvent) {
    this.replaceableEventDataLoader.clear({ pubkey: event.pubkey, kind: event.kind })
    this.replaceableEventDataLoader.prime(
      { pubkey: event.pubkey, kind: event.kind },
      Promise.resolve(event)
    )
    await indexedDb.putReplaceableEvent(event)
  }

  /** =========== Replaceable event =========== */

  /** The newest copy of one of the reader's own lists, for changing and publishing again. */
  async findOwnList(
    pubkey: string,
    kind: number,
    known: NEvent | null = null,
    { isRetry = false }: { isRetry?: boolean } = {}
  ) {
    const stored = (await indexedDb.getReplaceableEvent(pubkey, kind)) ?? null
    const own = [stored, known].filter((event): event is NEvent => event?.pubkey === pubkey)
    const newestKnown = own.sort((a, b) => compareEvents(b, a))[0] ?? null
    const relayList = await this.fetchRelayList(pubkey).catch(() => null)
    const home = this.normalizeRelayUrls(relayList?.write.slice(0, 8) ?? [])
    const urls = Array.from(new Set([...home, ...BIG_RELAY_URLS, ...ARCHIVE_RELAY_URLS]))
    if (isRetry) this.pool.wake(urls)

    const result = await findNewestList(
      this.pool,
      urls,
      { authors: [pubkey], kinds: [kind], limit: 5 },
      newestKnown,
      home
    )
    if (result.event && result.event.id !== stored?.id) {
      await indexedDb.putReplaceableEvent(result.event)
    }
    return result
  }

  async fetchFollowListEvent(pubkey: string, options?: { refresh?: boolean }) {
    return await this.fetchReplaceableEvent(pubkey, kinds.Contacts, undefined, options)
  }

  async fetchFollowings(pubkey: string) {
    const followListEvent = await this.fetchFollowListEvent(pubkey)
    return followListEvent ? getPubkeysFromPTags(followListEvent.tags) : []
  }

  /**
   * Who somebody follows, as soon as any relay knows. Good enough to start reading with, and never
   * saved: following and unfollowing always work from the complete lookup above.
   */
  async fetchFollowingsQuickly(pubkey: string) {
    const stored = await indexedDb.getReplaceableEvent(pubkey, kinds.Contacts)
    if (stored) return getPubkeysFromPTags(stored.tags)

    return new Promise<string[]>((resolve) => {
      let latest: NEvent | undefined
      let settle: ReturnType<typeof setTimeout> | undefined
      const finish = () => {
        clearTimeout(settle)
        resolve(latest ? getPubkeysFromPTags(latest.tags) : [])
      }
      void this.query(
        BIG_RELAY_URLS,
        { authors: [pubkey], kinds: [kinds.Contacts], limit: 1 },
        (event) => {
          if (!latest || latest.created_at < event.created_at) latest = event
          settle ??= setTimeout(finish, FOLLOWINGS_SETTLE_MS)
        },
        { timeoutMs: 4000 }
      ).then(finish, finish)
    })
  }

  async updateFollowListCache(evt: NEvent) {
    await this.updateReplaceableEventCache(evt)
  }

  async fetchMuteListEvent(pubkey: string) {
    return await this.fetchReplaceableEvent(pubkey, kinds.Mutelist)
  }

  async clearMuteListCache(pubkey: string) {
    this.replaceableEventDataLoader.clear({ pubkey, kind: kinds.Mutelist })
    await indexedDb.deleteReplaceableEvent(pubkey, kinds.Mutelist)
  }

  async fetchBookmarkListEvent(pubkey: string) {
    return this.fetchReplaceableEvent(pubkey, kinds.BookmarkList)
  }

  async fetchBlossomServerListEvent(pubkey: string) {
    return await this.fetchReplaceableEvent(pubkey, ExtendedKind.BLOSSOM_SERVER_LIST)
  }

  async fetchBlossomServerList(pubkey: string) {
    const evt = await this.fetchBlossomServerListEvent(pubkey)
    return evt ? getServersFromServerTags(evt.tags) : []
  }

  async fetchPinListEvent(pubkey: string) {
    return this.fetchReplaceableEvent(pubkey, kinds.Pinlist)
  }

  async fetchStarterPackEvents(pubkey: string) {
    const relayUrls = await this.resolveAuthorOutboxRelayUrls([pubkey], {
      authorRelayLimit: 6,
      maxRelayCount: 8
    })
    const events = await this.querySync(relayUrls, {
      kinds: [ExtendedKind.STARTER_PACK],
      authors: [pubkey]
    })
    return events.sort((a, b) => b.created_at - a.created_at)
  }

  async fetchStarterPackEvent(pubkey: string, dTag: string) {
    return await this.fetchReplaceableEvent(pubkey, ExtendedKind.STARTER_PACK, dTag)
  }

  async updateBlossomServerListEventCache(evt: NEvent) {
    await this.updateReplaceableEventCache(evt)
  }

  async fetchEmojiSetEvents(pointers: string[]) {
    const params = pointers
      .map((pointer) => {
        const [kindStr, pubkey, d = ''] = pointer.split(':')
        if (!pubkey || !kindStr) return null

        const kind = parseInt(kindStr, 10)
        if (kind !== kinds.Emojisets) return null

        return { pubkey, kind, d }
      })
      .filter(Boolean) as { pubkey: string; kind: number; d: string }[]
    return await this.replaceableEventDataLoader.loadMany(params)
  }

  // ================= Utils =================

  async generateSubRequestsForPubkeys(
    pubkeys: string[],
    _myPubkey?: string | null,
    options: { cachedOnly?: boolean } = {}
  ) {
    return this.buildAuthorOutboxSubRequests(pubkeys, options)
  }

  /** People whose own relays we have not learned yet. */
  async countUnknownRelayLists(pubkeys: string[]) {
    const stored = await indexedDb.getManyReplaceableEvents(pubkeys, kinds.RelayList)
    return stored.filter((event) => !event).length
  }
}

/** Resolves once the browser has nothing better to do, `delayMs` after the page opened. */
function whenIdle(delayMs: number) {
  return new Promise<void>((resolve) => {
    if (typeof window === 'undefined' || !window.requestIdleCallback) {
      resolve()
      return
    }
    setTimeout(() => window.requestIdleCallback(() => resolve(), { timeout: 5000 }), delayMs)
  })
}

function getNowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now()
  }

  return Date.now()
}

function roundDurationMs(startedAt: number) {
  return Math.round((getNowMs() - startedAt) * 10) / 10
}

const instance = ClientService.getInstance()
strangers.loadNotes = (pubkeys) => instance.loadStrangers(pubkeys)
strangers.getProfile = (pubkey) => {
  const event = instance.getCachedProfileEvent(pubkey)
  if (!event) return {}
  try {
    const profile = JSON.parse(event.content) ?? {}
    const text = (value: unknown) => (typeof value === 'string' ? value : undefined)
    return {
      name: text(profile.display_name) || text(profile.name),
      about: text(profile.about),
      picture: text(profile.picture),
      nip05: text(profile.nip05)
    }
  } catch {
    return {}
  }
}
export default instance
