import { PullToRefreshIndicator } from '@/components/icons/PullToRefreshIndicator'
import NewNotesButton from '@/components/NewNotesButton'
import { onAskedForLatest } from '@/lib/joy'
import { isTouchDevice } from '@/lib/utils'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useDeletedEvent } from '@/providers/DeletedEventProvider'
import { useDistractionFreeMode } from '@/providers/DistractionFreeModeProvider'
import { useLowBandwidthMode } from '@/providers/LowBandwidthModeProvider'
import { useMuteList } from '@/providers/MuteListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useFeedSpamFilter } from '@/hooks/useFeedSpamFilter'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useTextOnlyMode } from '@/providers/TextOnlyModeProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import client from '@/services/client.service'
import noteStatsService from '@/services/note-stats.service'
import { TFeedSubRequest } from '@/types'
import dayjs from 'dayjs'
import { Event, matchFilter } from 'nostr-tools'
import {
  forwardRef,
  startTransition,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState
} from 'react'
import { useTranslation } from 'react-i18next'
import PullToRefresh from 'react-simple-pull-to-refresh'
import { toast } from 'sonner'
import NoteCard, { NoteCardLoadingSkeleton } from '../NoteCard'
import PinnedNoteCard from '../PinnedNoteCard'
import { useVisibleNoteEvents } from './useVisibleNoteEvents'

const LIMIT = 200
/** With many relays each only needs its newest few; together they still give a full list. */
const LIMIT_PER_RELAY_WHEN_MANY = 100
const MANY_RELAYS = 5
const ALGO_LIMIT = 500
const SHOW_COUNT_STANDARD = 10
const SHOW_COUNT_TEXT_ONLY = 50
/** Start on the next notes well before the reader gets to them. */
const LOAD_AHEAD_MARGIN = '1600px 0px'
const SAVED_FEED_SIZE = 60
/** Once a feed has been on screen this long, newer notes wait behind "new notes". */
const SETTLE_MS = 2500

const newestFirst = (a: Event, b: Event) => b.created_at - a.created_at

/** One list without repeats, newest first. */
function mergeNotes(...lists: Event[][]) {
  return Array.from(new Map(lists.flat().map((event) => [event.id, event])).values()).sort(
    newestFirst
  )
}

function isSameList(a: Event[], b: Event[]) {
  return a.length === b.length && a.every((event, index) => event.id === b[index].id)
}

const NoteList = forwardRef(
  (
    {
      subRequests,
      showKinds,
      isMainFeed = false,
      mediaOnly = false,
      onDisableMediaOnly,
      filterMutedNotes = true,
      filterMutedWords = filterMutedNotes,
      hideReplies = false,
      hideUntrustedNotes = false,
      ignoreHashtagLimit = false,
      areAlgoRelays = false,
      showRelayCloseReason = false,
      pinnedEventIds = [],
      onEventsChange,
      additionalFilter,
      additionalFilteredOutMessage,
      stopAutoLoadWhenNoVisibleEvents = true,
      maxAutoLoadWhenNoVisibleEvents = 2,
      emptyStateMessage,
      initialEoseThreshold,
      feedCacheKey
    }: {
      subRequests: TFeedSubRequest[]
      showKinds: number[]
      isMainFeed?: boolean
      mediaOnly?: boolean
      onDisableMediaOnly?: () => void
      filterMutedNotes?: boolean
      /** A profile shows somebody you muted, but still not the words you muted. */
      filterMutedWords?: boolean
      hideReplies?: boolean
      hideUntrustedNotes?: boolean
      ignoreHashtagLimit?: boolean
      areAlgoRelays?: boolean
      showRelayCloseReason?: boolean
      pinnedEventIds?: string[]
      onEventsChange?: (events: Event[]) => void
      additionalFilter?: (event: Event) => boolean
      additionalFilteredOutMessage?: string
      stopAutoLoadWhenNoVisibleEvents?: boolean
      maxAutoLoadWhenNoVisibleEvents?: number
      emptyStateMessage?: string
      initialEoseThreshold?: number
      /** Remember this feed on the device, so it is there the moment the app opens. */
      feedCacheKey?: string
    },
    ref
  ) => {
    const { t } = useTranslation()
    const { startLogin, pubkey } = useNostr()
    const { markedPubkeys: spamMarkedPubkeySet } = useSpamFilter()
    const hideSpam = useFeedSpamFilter({ checkContent: filterMutedNotes })
    const { lowBandwidthMode } = useLowBandwidthMode()
    const { isUserTrusted } = useUserTrust()
    const { textOnlyMode } = useTextOnlyMode()
    const { mutePubkeySet, hasMutedWords } = useMuteList()
    const { hideContentMentioningMutedUsers, maxHashtags, maxMentions } = useContentPolicy()
    const { isEventDeleted } = useDeletedEvent()
    const { isDistractionFree } = useDistractionFreeMode()
    const showCountIncrement = textOnlyMode ? SHOW_COUNT_TEXT_ONLY : SHOW_COUNT_STANDARD
    const [events, setEvents] = useState<Event[]>([])
    const [newEvents, setNewEvents] = useState<Event[]>([])
    const [hasMore, setHasMore] = useState<boolean>(true)
    const [loading, setLoading] = useState(true)
    const [timelineKey, setTimelineKey] = useState<string | undefined>(undefined)
    const [refreshCount, setRefreshCount] = useState(0)
    const [showCount, setShowCount] = useState(showCountIncrement)
    const supportTouch = useMemo(() => isTouchDevice(), [])
    const bottomRef = useRef<HTMLDivElement | null>(null)
    const topRef = useRef<HTMLDivElement | null>(null)
    const refreshTimeoutRef = useRef<number | null>(null)
    const filteredOutAutoLoadCountRef = useRef(0)
    const subRequestsKey = JSON.stringify(subRequests)
    const showKindsKey = JSON.stringify(showKinds)
    const savedFeedKey = feedCacheKey
      ? `feed:${feedCacheKey}:${showKindsKey}:${hideReplies ? 'notes' : 'all'}`
      : undefined
    const eventsRef = useRef<Event[]>(events)
    eventsRef.current = events
    const lastShownAtRef = useRef(Infinity)
    const shownFeedRef = useRef<string | undefined>(undefined)
    const firstShownAtRef = useRef(0)
    const lastRefreshRef = useRef(0)
    const savedSignatureRef = useRef('')
    const {
      filteredNewEvents,
      cacheableEvents,
      hashtagLimitFilteredOutAll,
      mediaOnlyFilteredOutAll,
      visibleEvents
    } = useVisibleNoteEvents({
      hideSpam,
      additionalFilter,
      events,
      filterMutedNotes,
      filterMutedWords,
      hasMutedWords,
      hideContentMentioningMutedUsers: !!hideContentMentioningMutedUsers,
      hideReplies,
      hideUntrustedNotes,
      ignoreHashtagLimit,
      isEventDeleted,
      isUserTrusted,
      mediaOnly,
      maxHashtags,
      maxMentions,
      mutePubkeySet,
      newEvents,
      pinnedEventIds,
      spamMarkedPubkeySet
    })
    const showFilteredOutState = !loading && events.length > 0 && visibleEvents.length === 0
    const filteredOutMessage = mediaOnlyFilteredOutAll
      ? t('This relay is returning posts, but the media-only filter is hiding them.')
      : hashtagLimitFilteredOutAll
        ? t('This feed is returning posts, but the hashtag filter is hiding them.')
        : additionalFilteredOutMessage || t('No notes match the current filters.')

    const filteredEvents = useMemo(
      () => visibleEvents.slice(0, showCount),
      [visibleEvents, showCount]
    )
    lastShownAtRef.current = filteredEvents[filteredEvents.length - 1]?.created_at ?? Infinity

    const scrollToTop = (behavior: ScrollBehavior = 'instant') => {
      setTimeout(() => {
        topRef.current?.scrollIntoView({ behavior, block: 'start' })
      }, 20)
    }

    const refresh = () => {
      scrollToTop()
      if (refreshTimeoutRef.current !== null) {
        window.clearTimeout(refreshTimeoutRef.current)
      }

      refreshTimeoutRef.current = window.setTimeout(() => {
        filteredOutAutoLoadCountRef.current = 0
        setRefreshCount((count) => count + 1)
        refreshTimeoutRef.current = null
      }, 250)
    }

    const refreshRef = useRef(refresh)
    refreshRef.current = refresh
    useEffect(
      () =>
        onAskedForLatest(() => {
          // Every page stays open behind the one on the screen.
          if (topRef.current?.getClientRects().length) refreshRef.current()
        }),
      []
    )

    useImperativeHandle(ref, () => ({ scrollToTop, refresh }), [])

    useEffect(() => {
      return () => {
        if (refreshTimeoutRef.current !== null) {
          window.clearTimeout(refreshTimeoutRef.current)
        }
      }
    }, [])

    useEffect(() => {
      if (visibleEvents.length > 0) {
        filteredOutAutoLoadCountRef.current = 0
      }
    }, [visibleEvents.length])

    // Put the last visit's notes up straight away, before we even know which relays to ask.
    useEffect(() => {
      if (!savedFeedKey) return
      let cancelled = false

      void client.getSavedFeed(savedFeedKey).then((saved) => {
        if (cancelled || !saved?.length || eventsRef.current.length > 0) return
        shownFeedRef.current = savedFeedKey
        firstShownAtRef.current = Date.now()
        setEvents(saved)
      })

      return () => {
        cancelled = true
      }
    }, [savedFeedKey])

    useEffect(() => {
      if (!savedFeedKey || shownFeedRef.current !== savedFeedKey || !cacheableEvents.length) return

      const toSave = cacheableEvents.slice(0, SAVED_FEED_SIZE)
      const signature = `${savedFeedKey}|${toSave.length}|${toSave[0].id}|${toSave[toSave.length - 1].id}`
      if (signature === savedSignatureRef.current) return

      const timer = window.setTimeout(() => {
        savedSignatureRef.current = signature
        void client.saveFeed(savedFeedKey, toSave)
      }, 1500)
      return () => window.clearTimeout(timer)
    }, [savedFeedKey, cacheableEvents])

    useEffect(() => {
      if (!subRequests.length) return

      const feedId = savedFeedKey
        ? `${savedFeedKey}`
        : `${subRequestsKey}:${showKindsKey}:${refreshCount}`
      // Same feed through other relays: keep what is on screen and add to it.
      const keepShown =
        !!savedFeedKey && shownFeedRef.current === feedId && lastRefreshRef.current === refreshCount
      lastRefreshRef.current = refreshCount

      async function init() {
        setLoading(true)
        if (!keepShown) {
          shownFeedRef.current = undefined
          firstShownAtRef.current = 0
          setEvents([])
          setNewEvents([])
        }
        setHasMore(true)

        if (showKinds.length === 0) {
          setLoading(false)
          setHasMore(false)
          return () => {}
        }

        const { closer, timelineKey } = await client.subscribeTimeline(
          subRequests.map(({ urls, filter }) => ({
            urls,
            filter: {
              kinds: showKinds,
              ...filter,
              limit: areAlgoRelays
                ? ALGO_LIMIT
                : subRequests.length >= MANY_RELAYS
                  ? LIMIT_PER_RELAY_WHEN_MANY
                  : LIMIT
            }
          })),
          {
            onEvents: (events, eosed, completeUntil) => {
              if (events.length > 0) {
                shownFeedRef.current = feedId
                firstShownAtRef.current ||= Date.now()

                const shown = eventsRef.current
                const isSettled = Date.now() - firstShownAtRef.current > SETTLE_MS
                if (isSettled && !areAlgoRelays && shown.length > 0) {
                  // Somebody is reading: never push the page down under them.
                  const newest = shown[0].created_at
                  const shownIds = new Set(shown.map((event) => event.id))
                  const late = events.filter(
                    (event) =>
                      event.created_at > newest &&
                      event.pubkey !== pubkey &&
                      !shownIds.has(event.id)
                  )
                  if (late.length > 0) {
                    const lateIds = new Set(late.map((event) => event.id))
                    events = events.filter((event) => !lateIds.has(event.id))
                    setNewEvents((old) => {
                      const known = new Set(old.map((event) => event.id))
                      return [...old, ...late.filter((event) => !known.has(event.id))].sort(
                        (a, b) => b.created_at - a.created_at
                      )
                    })
                  }
                }
                const next = events
                const keepFrom = Math.min(completeUntil, lastShownAtRef.current)
                const update = () =>
                  setEvents((old) => {
                    if (areAlgoRelays || !old.length) return next
                    // Keep what is being read. Further down, older notes wait until the busiest
                    // relays have been read that far back, or some would be skipped for good.
                    const kept = old.filter((event) => event.created_at >= keepFrom)
                    const merged = mergeNotes(kept, next)
                    return isSameList(old, merged) ? old : merged
                  })
                if (shown.length > 0) startTransition(update)
                else update()
              }
              if (areAlgoRelays) {
                setHasMore(false)
              }
              if (eosed) {
                setLoading(false)
                setHasMore(events.length > 0)
              }
            },
            onNew: (event) => {
              if (pubkey && event.pubkey === pubkey) {
                // If the new event is from the current user, insert it directly into the feed
                setEvents((oldEvents) =>
                  oldEvents.some((e) => e.id === event.id) ? oldEvents : [event, ...oldEvents]
                )
              } else {
                // Otherwise, buffer it and show the New Notes button
                setNewEvents((oldEvents) =>
                  [event, ...oldEvents].sort((a, b) => b.created_at - a.created_at)
                )
              }
            },
            onClose: (url, reason) => {
              if (!showRelayCloseReason) return
              // ignore reasons from nostr-tools
              if (
                [
                  'closed by caller',
                  'relay connection errored',
                  'relay connection closed',
                  'pingpong timed out',
                  'relay connection closed by us'
                ].includes(reason)
              ) {
                return
              }

              toast.error(`${url}: ${reason}`)
            }
          },
          {
            startLogin,
            needSort: !areAlgoRelays,
            recentFeedKey: savedFeedKey && !areAlgoRelays ? savedFeedKey : undefined,
            initialEoseThreshold
          }
        )
        setTimelineKey(timelineKey)
        return closer
      }

      const promise = init()
      return () => {
        promise.then((closer) => closer())
      }
    }, [
      subRequestsKey,
      refreshCount,
      showKindsKey,
      isMainFeed,
      areAlgoRelays,
      initialEoseThreshold
    ])

    useEffect(() => {
      if (!pubkey || !subRequests.length || showKinds.length === 0) {
        return
      }

      const handler = (data: globalThis.Event) => {
        const event = (data as CustomEvent<Event>).detail
        if (event.pubkey !== pubkey) {
          return
        }

        const matchesFeed = subRequests.some(({ filter }) =>
          matchFilter(
            {
              kinds: showKinds,
              ...filter
            },
            event
          )
        )
        if (!matchesFeed) {
          return
        }

        client.addEventToCache(event)
        setNewEvents((oldEvents) => oldEvents.filter((oldEvent) => oldEvent.id !== event.id))
        setEvents((oldEvents) => {
          if (oldEvents.some((oldEvent) => oldEvent.id === event.id)) {
            return oldEvents
          }

          return [event, ...oldEvents].sort((a, b) => b.created_at - a.created_at)
        })
      }

      client.addEventListener('newEvent', handler)
      return () => {
        client.removeEventListener('newEvent', handler)
      }
    }, [pubkey, showKindsKey, subRequestsKey])

    useEffect(() => {
      if (onEventsChange) {
        onEventsChange(events)
      }
    }, [events, onEventsChange])

    useEffect(() => {
      if (lowBandwidthMode || !visibleEvents.length) return

      // Likes and reposts for the next screenful only. Each note brings dozens of replies from
      // every relay, so counting far ahead slows down the notes being read.
      const notesToPrefetch = visibleEvents.slice(0, showCount + showCountIncrement)
      const relayUrls = Array.from(new Set(subRequests.flatMap((request) => request.urls))).slice(
        0,
        20
      )
      noteStatsService.prefetchNoteStats(notesToPrefetch, pubkey, undefined, relayUrls)
    }, [visibleEvents, showCount, showCountIncrement, pubkey, lowBandwidthMode, subRequests])

    useEffect(() => {
      const options = {
        root: null,
        rootMargin: LOAD_AHEAD_MARGIN,
        threshold: 0
      }

      const loadMore = async () => {
        const remainingVisibleEvents = visibleEvents.length - showCount
        if (remainingVisibleEvents > 0) {
          // Prepared in the background, in slices, so scrolling stays smooth meanwhile.
          startTransition(() => setShowCount((prev) => prev + showCountIncrement))
          if (remainingVisibleEvents > showCountIncrement) {
            return
          }
        }

        // Avoid a runaway load-more loop when filters hide every fetched event.
        const noVisibleEventsButLoaded = visibleEvents.length === 0 && events.length > 0

        if (noVisibleEventsButLoaded) {
          // If only the local spam check emptied this page, try the next bounded batch.
          if (stopAutoLoadWhenNoVisibleEvents && !cacheableEvents.length) {
            return
          }

          if (filteredOutAutoLoadCountRef.current >= maxAutoLoadWhenNoVisibleEvents) {
            return
          }
        }

        if (!timelineKey || loading || !hasMore) return
        setLoading(true)
        const newEvents = await client.loadMoreTimeline(
          timelineKey,
          events.length ? events[events.length - 1].created_at - 1 : dayjs().unix(),
          LIMIT
        )
        setLoading(false)
        if (newEvents.length === 0) {
          setHasMore(false)
          return
        }

        if (noVisibleEventsButLoaded) {
          filteredOutAutoLoadCountRef.current += 1
        }

        startTransition(() => setEvents((oldEvents) => mergeNotes(oldEvents, newEvents)))
      }

      const observerInstance = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasMore) {
          loadMore()
        }
      }, options)

      const currentBottomRef = bottomRef.current

      if (currentBottomRef) {
        observerInstance.observe(currentBottomRef)
      }

      return () => {
        if (observerInstance && currentBottomRef) {
          observerInstance.unobserve(currentBottomRef)
        }
      }
    }, [
      loading,
      hasMore,
      events,
      showCount,
      showCountIncrement,
      timelineKey,
      visibleEvents.length,
      cacheableEvents.length,
      stopAutoLoadWhenNoVisibleEvents,
      maxAutoLoadWhenNoVisibleEvents
    ])

    const showNewEvents = () => {
      setEvents((oldEvents) => mergeNotes(newEvents, oldEvents))
      setNewEvents([])
      setTimeout(() => {
        scrollToTop('smooth')
      }, 0)
    }

    const list = (
      <div className="min-h-screen">
        <ul role="feed" aria-label="Notes feed" className="list-none">
          {pinnedEventIds.map((id) => (
            <li key={id}>
              <PinnedNoteCard eventId={id} className="w-full" />
            </li>
          ))}
          {filteredEvents.map((event) => (
            <li key={event.id}>
              <NoteCard
                className="w-full"
                event={event}
                filterMutedNotes={filterMutedNotes}
                filterMutedWords={filterMutedWords}
              />
            </li>
          ))}
        </ul>
        {loading ? (
          <div ref={bottomRef}>
            <div role="status" aria-live="polite" className="sr-only">
              {loading && t('Loading more posts')}
            </div>
            <NoteCardLoadingSkeleton />
          </div>
        ) : showFilteredOutState ? (
          <div className="q-end">
            <div>{filteredOutMessage}</div>
            {mediaOnlyFilteredOutAll && onDisableMediaOnly && (
              <button type="button" className="q-word" onClick={onDisableMediaOnly}>
                {t('Show posts without media')}
              </button>
            )}
          </div>
        ) : hasMore ? (
          <div ref={bottomRef}>
            <NoteCardLoadingSkeleton />
          </div>
        ) : events.length ? (
          <div role="status" aria-live="polite" className="q-end">
            {t('That’s everything.', { defaultValue: 'That’s everything.' })}
          </div>
        ) : emptyStateMessage ? (
          <div className="q-end">{emptyStateMessage}</div>
        ) : (
          <div className="q-end">
            {t('Nothing came back.', { defaultValue: 'Nothing came back.' })}{' '}
            <button
              type="button"
              className="q-word"
              onClick={() => setRefreshCount((count) => count + 1)}
            >
              {t('Try again', { defaultValue: 'Try again' })}
            </button>
          </div>
        )}
      </div>
    )

    return (
      <div>
        {filteredNewEvents.length > 0 && !isDistractionFree && (
          <NewNotesButton newEvents={filteredNewEvents} onClick={showNewEvents} />
        )}
        <div ref={topRef} className="scroll-mt-[calc(6rem+1px)]" />
        {supportTouch ? (
          <PullToRefresh
            refreshingContent={<PullToRefreshIndicator />}
            onRefresh={async () => {
              refresh()
              await new Promise((resolve) => setTimeout(resolve, 1000))
            }}
            pullingContent=""
          >
            {list}
          </PullToRefresh>
        ) : (
          list
        )}
        <div className="h-40" />
      </div>
    )
  }
)
NoteList.displayName = 'NoteList'
export default NoteList

export type TNoteListRef = {
  scrollToTop: (behavior?: ScrollBehavior) => void
  refresh: () => void
}
