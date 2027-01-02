import { onAskedForLatest } from '@/lib/joy'
import NoteCard, { NoteCardLoadingSkeleton } from '@/components/NoteCard'
import { BIG_RELAY_URLS } from '@/constants'
import { useSpamPartition } from '@/hooks/useSpamPartition'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useDeletedEvent } from '@/providers/DeletedEventProvider'
import { useMuteList } from '@/providers/MuteListProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import client from '@/services/client.service'
import noteStatsService from '@/services/note-stats.service'
import { NostrEvent } from 'nostr-tools'
import { startTransition, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { filterVisibleNoteEvents } from '../NoteList/visibility'

const SHOW_COUNT = 10
const NO_PINS = new Set<string>()
/** A list that has been up this long is being read; refresh only what is below it. */
const SETTLE_MS = 2500
/** One relay serves this list, so an empty answer is tried again before giving up. */
const RETRY_DELAYS_MS = [500, 1500]

export default function TrendingNotes({ showHeader = true }: { showHeader?: boolean } = {}) {
  const { t } = useTranslation()
  const listRef = useRef<HTMLDivElement>(null)
  const { isEventDeleted } = useDeletedEvent()
  const { mutePubkeySet, getMutedWords, getMutedTags } = useMuteList()
  const { hideContentMentioningMutedUsers, maxHashtags, maxMentions } = useContentPolicy()
  const { markedPubkeys, markNotSpam } = useSpamFilter()
  const { hideUntrustedNotes, isUserTrusted } = useUserTrust()
  const [trendingNotes, setTrendingNotes] = useState<NostrEvent[]>([])
  const [showCount, setShowCount] = useState(10)
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [showHidden, setShowHidden] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const showCountRef = useRef(showCount)
  showCountRef.current = showCount
  const mutedWordsLower = useMemo(
    () => getMutedWords().map((word) => word.toLowerCase()),
    [getMutedWords]
  )
  const allowedEvents = useMemo(
    () =>
      filterVisibleNoteEvents(trendingNotes, {
        filterMutedNotes: true,
        hideContentMentioningMutedUsers: !!hideContentMentioningMutedUsers,
        hideReplies: false,
        hideUntrustedNotes,
        isEventDeleted,
        isUserTrusted,
        maxHashtags,
        maxMentions,
        mediaOnly: false,
        mutePubkeySet,
        mutedTags: getMutedTags(),
        mutedWordsLower,
        pinnedEventHexIdSet: NO_PINS,
        spamMarkedPubkeySet: markedPubkeys
      }),
    [
      trendingNotes,
      hideContentMentioningMutedUsers,
      hideUntrustedNotes,
      isEventDeleted,
      isUserTrusted,
      maxHashtags,
      maxMentions,
      mutePubkeySet,
      getMutedTags,
      mutedWordsLower,
      markedPubkeys
    ]
  )
  const { hidden: hiddenEvents } = useSpamPartition(allowedEvents, showCount + SHOW_COUNT)
  // Notes don't wait for a closer look at who wrote them, so the list never jumps.
  const visibleEvents = useMemo(() => {
    const hiddenIds = new Set(hiddenEvents.map((event) => event.id))
    return hiddenIds.size
      ? allowedEvents.filter((event) => !hiddenIds.has(event.id))
      : allowedEvents
  }, [allowedEvents, hiddenEvents])
  const filteredEvents = useMemo(
    () => visibleEvents.slice(0, showCount),
    [visibleEvents, showCount]
  )

  useEffect(() => {
    let cancelled = false
    let savedShownAt = 0
    let isFresh = false
    let retryTimer: number | undefined
    setLoading(true)

    void client.getSavedTrendingNotes().then((saved) => {
      if (cancelled || isFresh || !saved.length) return
      savedShownAt = Date.now()
      setTrendingNotes(saved)
    })

    const load = async (retries: number) => {
      const events = await client.fetchTrendingNotes()
      if (cancelled) return
      if (!events.length) {
        if (retries < RETRY_DELAYS_MS.length) {
          retryTimer = window.setTimeout(() => void load(retries + 1), RETRY_DELAYS_MS[retries])
        } else {
          setLoading(false)
        }
        return
      }
      isFresh = true
      const isBeingRead =
        savedShownAt > 0 &&
        ((listRef.current?.getBoundingClientRect().top ?? 0) < -200 ||
          Date.now() - savedShownAt > SETTLE_MS)
      setTrendingNotes((shown) => {
        if (!isBeingRead) return events
        const kept = shown.slice(0, showCountRef.current)
        const keptIds = new Set(kept.map((event) => event.id))
        return [...kept, ...events.filter((event) => !keptIds.has(event.id))]
      })

      // Slower relays only add to the end, so nothing moves while it is being read.
      const all = await client.fetchAllTrendingNotes()
      if (cancelled) return
      setTrendingNotes((shown) => {
        const shownIds = new Set(shown.map((event) => event.id))
        const more = all.filter((event) => !shownIds.has(event.id))
        return more.length ? [...shown, ...more] : shown
      })
      setLoading(false)
    }
    void load(0)

    return () => {
      cancelled = true
      window.clearTimeout(retryTimer)
    }
  }, [attempt])

  useEffect(
    () =>
      onAskedForLatest(() => {
        if (!listRef.current?.getClientRects().length) return
        ;(listRef.current.closest('.q-scroll') ?? window).scrollTo({ top: 0, behavior: 'smooth' })
        setAttempt((count) => count + 1)
      }),
    []
  )

  // Keep the original ranked cache so changing the filter also works offline.
  useEffect(() => {
    if (!hiddenEvents.length) setShowHidden(false)
  }, [hiddenEvents.length])

  // Likes and reposts for the next screenful, not for all hundred notes at once.
  useEffect(() => {
    if (!visibleEvents.length) return
    noteStatsService.prefetchNoteStats(
      visibleEvents.slice(0, showCount + SHOW_COUNT),
      undefined,
      undefined,
      BIG_RELAY_URLS
    )
  }, [visibleEvents, showCount])

  useEffect(() => {
    if (showCount >= visibleEvents.length) return

    const options = {
      root: null,
      rootMargin: '1600px 0px',
      threshold: 0
    }

    const observerInstance = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        startTransition(() => setShowCount((prev) => prev + SHOW_COUNT))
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
  }, [loading, visibleEvents.length, showCount])

  return (
    <div className="min-h-screen" ref={listRef}>
      {showHeader && <h2 className="q-title-sm pt-8">{t('Trending Notes')}</h2>}
      {filteredEvents.map((event) => (
        <NoteCard key={event.id} className="w-full" event={event} />
      ))}
      {showCount < visibleEvents.length || loading ? (
        <div ref={bottomRef}>
          <NoteCardLoadingSkeleton />
        </div>
      ) : trendingNotes.length === 0 ? (
        <div className="q-end">
          {t('Nothing came back.', { defaultValue: 'Nothing came back.' })}{' '}
          <button
            type="button"
            className="q-word"
            onClick={() => setAttempt((current) => current + 1)}
          >
            {t('Try again', { defaultValue: 'Try again' })}
          </button>
        </div>
      ) : (
        <div className="q-end">
          <p>{t('That’s everything.', { defaultValue: 'That’s everything.' })}</p>
          {hiddenEvents.length > 0 && (
            <button
              type="button"
              className="q-w"
              aria-expanded={showHidden}
              onClick={() => setShowHidden(!showHidden)}
            >
              {showHidden
                ? t('Hide likely spam', { defaultValue: 'Hide likely spam' })
                : t('{{count}} more might be spam', {
                    count: hiddenEvents.length,
                    defaultValue: '{{count}} more might be spam'
                  })}
            </button>
          )}
        </div>
      )}
      {showHidden &&
        hiddenEvents.map((event) => (
          <div key={event.id}>
            <NoteCard className="w-full" event={event} />
            <button type="button" className="q-word" onClick={() => markNotSpam(event.pubkey)}>
              {t('Not spam', { defaultValue: 'Not spam' })}
            </button>
          </div>
        ))}
    </div>
  )
}
