import { BIG_RELAY_URLS, ExtendedKind } from '@/constants'
import {
  getParentETag,
  getReplaceableCoordinateFromEvent,
  getRootATag,
  getRootETag,
  getRootEventHexId,
  hasExcessiveHashtags,
  hasExcessiveMentions,
  isMentioningMutedUsers,
  isReplaceableEvent,
  isReplyNoteEvent
} from '@/lib/event'
import { reconcileSpamRepliesExpansionScope } from '@/lib/reply-spam'
import { buildReplyFilters } from '@/lib/reply-query'
import { useNSpamEventPartition } from '@/hooks/useNSpamEventPartition'
import { toNote } from '@/lib/link'
import { generateBech32IdFromETag, tagNameEquals } from '@/lib/tag'
import { useSecondaryPage } from '@/PageManager'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useFollowList } from '@/providers/FollowListProvider'
import { useMuteList } from '@/providers/MuteListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useReply } from '@/providers/ReplyProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import { usePinnedReplies } from '@/providers/PinnedRepliesProvider'
import client from '@/services/client.service'
import { Event as NEvent } from 'nostr-tools'
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import ReplyNote, { ReplyNoteSkeleton } from '../ReplyNote'

type TRootInfo =
  | { type: 'E'; id: string; pubkey: string }
  | { type: 'A'; id: string; eventId: string; pubkey: string; relay?: string }
  | { type: 'I'; id: string }

const LIMIT = 100
const SHOW_COUNT = 10

export default function ReplyNoteList({ index, event }: { index?: number; event: NEvent }) {
  const { t } = useTranslation()
  const { push, currentIndex } = useSecondaryPage()
  const { hideUntrustedInteractions, isUserTrustedForInteractions } = useUserTrust()
  const { pubkey } = useNostr()
  const { followings } = useFollowList()
  const {
    enabled: spamFilterEnabled,
    markedPubkeys,
    safelistedPubkeys,
    personalizationSignature,
    markNotSpam
  } = useSpamFilter()
  const { mutePubkeySet } = useMuteList()
  const { hideContentMentioningMutedUsers, maxHashtags, maxMentions } = useContentPolicy()
  const [rootInfo, setRootInfo] = useState<TRootInfo | undefined>(undefined)
  const { repliesMap, addReplies } = useReply()
  const { getPinnedReplies } = usePinnedReplies()
  const followedPubkeys = useMemo(
    () => new Set(followings.map((following) => following.trim().toLowerCase())),
    [followings]
  )
  const replies = useMemo(() => {
    const replyIdSet = new Set<string>()
    const replyEvents: NEvent[] = []
    const currentEventKey = isReplaceableEvent(event.kind)
      ? getReplaceableCoordinateFromEvent(event)
      : event.id
    let parentEventKeys = [currentEventKey]
    while (parentEventKeys.length > 0) {
      const events = parentEventKeys.flatMap((id) => repliesMap.get(id)?.events || [])
      events.forEach((evt) => {
        if (replyIdSet.has(evt.id)) return
        if (mutePubkeySet.has(evt.pubkey)) return
        if (hideContentMentioningMutedUsers && isMentioningMutedUsers(evt, mutePubkeySet)) return
        if (hasExcessiveHashtags(evt, maxHashtags)) return
        if (hasExcessiveMentions(evt, maxMentions)) return

        replyIdSet.add(evt.id)
        replyEvents.push(evt)
      })
      parentEventKeys = events.map((evt) => evt.id)
    }
    return replyEvents.sort((a, b) => a.created_at - b.created_at)
  }, [
    event.id,
    repliesMap,
    mutePubkeySet,
    hideContentMentioningMutedUsers,
    maxHashtags,
    maxMentions
  ])

  // Separate pinned and unpinned replies
  const isVisibleReply = useCallback(
    (reply: NEvent) => {
      if (!hideUntrustedInteractions) {
        return true
      }
      if (isUserTrustedForInteractions(reply.pubkey)) {
        return true
      }

      const repliesForThisReply = repliesMap.get(reply.id)
      return !!repliesForThisReply?.events.some((evt) => isUserTrustedForInteractions(evt.pubkey))
    },
    [hideUntrustedInteractions, isUserTrustedForInteractions, repliesMap]
  )

  const trustVisibleReplies = useMemo(
    () => replies.filter(isVisibleReply),
    [replies, isVisibleReply]
  )
  const {
    partition: spamPartition,
    retry: retrySpamScoring,
    scoringError: spamScoringError
  } = useNSpamEventPartition(trustVisibleReplies, {
    currentPubkey: pubkey,
    enabled: spamFilterEnabled,
    followedPubkeys,
    markedPubkeys,
    safelistedPubkeys,
    signature: personalizationSignature
  })

  const { pinnedReplies, unpinnedReplies } = useMemo(() => {
    const threadId = event.id // Use the current event as the thread ID
    const pinnedIds = new Set(getPinnedReplies(threadId))

    const pinned: NEvent[] = []
    const unpinned: NEvent[] = []

    spamPartition.visible.forEach((reply) => {
      if (pinnedIds.has(reply.id)) {
        pinned.push(reply)
      } else {
        unpinned.push(reply)
      }
    })

    return { pinnedReplies: pinned, unpinnedReplies: unpinned }
  }, [spamPartition.visible, event.id, getPinnedReplies])
  const spamRepliesExpansionScope = `${event.id}\u001d${pubkey ?? ''}\u001d${personalizationSignature}`
  const [expandedSpamRepliesScope, setExpandedSpamRepliesScope] = useState<string>()
  const isSpamRepliesExpanded = expandedSpamRepliesScope === spamRepliesExpansionScope

  useEffect(() => {
    setExpandedSpamRepliesScope((expandedScope) =>
      reconcileSpamRepliesExpansionScope(
        expandedScope,
        spamRepliesExpansionScope,
        spamPartition.hidden.length
      )
    )
  }, [spamPartition.hidden.length, spamRepliesExpansionScope])
  const [timelineKey, setTimelineKey] = useState<string | undefined>(undefined)
  const [until, setUntil] = useState<number | undefined>(undefined)
  const [loading, setLoading] = useState<boolean>(false)
  const [showCount, setShowCount] = useState(SHOW_COUNT)
  const [highlightReplyId, setHighlightReplyId] = useState<string | undefined>(undefined)
  const replyRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const fetchRootEvent = async () => {
      let root: TRootInfo = isReplaceableEvent(event.kind)
        ? {
            type: 'A',
            id: getReplaceableCoordinateFromEvent(event),
            eventId: event.id,
            pubkey: event.pubkey,
            relay: client.getEventHint(event.id)
          }
        : { type: 'E', id: event.id, pubkey: event.pubkey }
      const rootETag = getRootETag(event)
      if (rootETag) {
        const [, rootEventHexId, , , rootEventPubkey] = rootETag
        if (rootEventHexId && rootEventPubkey) {
          root = { type: 'E', id: rootEventHexId, pubkey: rootEventPubkey }
        } else {
          const rootEventId = generateBech32IdFromETag(rootETag)
          if (rootEventId) {
            const rootEvent = await client.fetchEvent(rootEventId)
            if (rootEvent) {
              root = { type: 'E', id: rootEvent.id, pubkey: rootEvent.pubkey }
            }
          }
        }
      } else if (event.kind === ExtendedKind.COMMENT) {
        const rootATag = getRootATag(event)
        if (rootATag) {
          const [, coordinate, relay] = rootATag
          const [, pubkey] = coordinate.split(':')
          root = { type: 'A', id: coordinate, eventId: event.id, pubkey, relay }
        }
        const rootITag = event.tags.find(tagNameEquals('I'))
        if (rootITag) {
          root = { type: 'I', id: rootITag[1] }
        }
      }
      setRootInfo(root)
    }
    fetchRootEvent()
  }, [event])

  const onNewReply = useCallback((evt: NEvent) => {
    addReplies([evt])
  }, [])

  useEffect(() => {
    if (!rootInfo) return
    const handleEventPublished = (data: Event) => {
      const customEvent = data as CustomEvent<NEvent>
      const evt = customEvent.detail
      const rootId = getRootEventHexId(evt)
      if (rootId === rootInfo.id && isReplyNoteEvent(evt)) {
        onNewReply(evt)
      }
    }

    client.addEventListener('newEvent', handleEventPublished)
    return () => {
      client.removeEventListener('newEvent', handleEventPublished)
    }
  }, [rootInfo, onNewReply])

  useEffect(() => {
    if (loading || !rootInfo || (index !== undefined && currentIndex !== index)) return

    const init = async () => {
      setLoading(true)

      try {
        const seenOn =
          rootInfo.type === 'E'
            ? client.getSeenEventRelayUrls(rootInfo.id)
            : rootInfo.type === 'A'
              ? client.getSeenEventRelayUrls(rootInfo.eventId)
              : []
        if (rootInfo.type === 'A' && rootInfo.relay) {
          seenOn.unshift(rootInfo.relay)
        }
        const relayUrls = await client.resolveAuthorOutboxRelayUrls(
          [(rootInfo as { pubkey?: string }).pubkey ?? event.pubkey],
          {
            authorRelayLimit: 6,
            maxRelayCount: 10,
            relayHintsByPubkey: new Map([
              [(rootInfo as { pubkey?: string }).pubkey ?? event.pubkey, seenOn]
            ])
          }
        )

        const filters = buildReplyFilters(rootInfo, LIMIT)
        if (rootInfo.type === 'A' && rootInfo.relay) {
          relayUrls.push(rootInfo.relay)
        }
        const { closer, timelineKey } = await client.subscribeTimeline(
          filters.map((filter) => ({
            urls: relayUrls.slice(0, 5),
            filter
          })),
          {
            onEvents: (evts, eosed, completeUntil) => {
              if (evts.length > 0) {
                addReplies(evts.filter((evt) => isReplyNoteEvent(evt)))
              }
              if (eosed) {
                const hasOlder = evts.length >= LIMIT || (evts.length > 0 && completeUntil > 0)
                setUntil(hasOlder ? evts[evts.length - 1].created_at - 1 : undefined)
                setLoading(false)
              }
            },
            onNew: (evt) => {
              if (!isReplyNoteEvent(evt)) return
              addReplies([evt])
            }
          }
        )
        setTimelineKey(timelineKey)
        return closer
      } catch {
        setLoading(false)
      }
      return
    }

    const promise = init()
    return () => {
      promise.then((closer) => closer?.())
    }
  }, [rootInfo, currentIndex, index, onNewReply])

  useEffect(() => {
    if (replies.length === 0) {
      loadMore()
    }
  }, [replies])

  useEffect(() => {
    const options = {
      root: null,
      rootMargin: '1000px 0px',
      threshold: 0.1
    }

    const observerInstance = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && showCount < unpinnedReplies.length) {
        setShowCount((prev) => prev + SHOW_COUNT)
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
  }, [unpinnedReplies, showCount])

  const loadMore = useCallback(async () => {
    if (loading || !until || !timelineKey) return

    setLoading(true)
    const events = await client.loadMoreTimeline(timelineKey, until, LIMIT)
    const olderEvents = events.filter((evt) => isReplyNoteEvent(evt))
    if (olderEvents.length > 0) {
      addReplies(olderEvents)
    }
    setUntil(events.length ? events[events.length - 1].created_at - 1 : undefined)
    setLoading(false)
  }, [loading, until, timelineKey])

  const highlightReply = useCallback((eventId: string, scrollTo = true) => {
    if (scrollTo) {
      const ref = replyRefs.current[eventId]
      if (ref) {
        ref.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }
    }
    setHighlightReplyId(eventId)
    setTimeout(() => {
      setHighlightReplyId((pre) => (pre === eventId ? undefined : pre))
    }, 1500)
  }, [])

  const renderReply = (reply: NEvent, isPinned = false, after?: ReactNode) => {
    const parentETag = getParentETag(reply)
    const parentEventHexId = parentETag?.[1]
    const parentEventId = parentETag ? generateBech32IdFromETag(parentETag) : undefined
    return (
      <div ref={(el) => (replyRefs.current[reply.id] = el)} key={reply.id} className="scroll-mt-32">
        <ReplyNote
          event={reply}
          parentEventId={event.id !== parentEventHexId ? parentEventId : undefined}
          onClickParent={() => {
            if (!parentEventHexId) return
            if (replies.every((r) => r.id !== parentEventHexId)) {
              push(toNote(parentEventId ?? parentEventHexId))
              return
            }
            highlightReply(parentEventHexId)
          }}
          highlight={highlightReplyId === reply.id}
          isPinned={isPinned}
        />
        {after}
      </div>
    )
  }

  return (
    <div>
      {!loading && until && until > event.created_at && (
        <button type="button" className="q-w" onClick={loadMore}>
          {t('load more older replies')}
        </button>
      )}
      <div className="qm">
        {pinnedReplies.map((reply) => renderReply(reply, true))}
        {unpinnedReplies.slice(0, showCount).map((reply) => renderReply(reply))}
        {loading && replies.length === 0 && <ReplyNoteSkeleton />}
      </div>

      {spamPartition.pending.length > 0 && (
        <div className="q-row text-[14.5px] text-muted-foreground" aria-live="polite">
          <span>
            {spamScoringError
              ? t('Some replies are waiting for a spam check.', {
                  defaultValue: 'Some replies are waiting for a spam check.'
                })
              : t('Checking replies', { defaultValue: 'Checking replies' })}
          </span>
          {spamScoringError && (
            <button type="button" className="q-w" data-on="true" onClick={retrySpamScoring}>
              {t('Retry', { defaultValue: 'Retry' })}
            </button>
          )}
        </div>
      )}

      {spamPartition.hidden.length > 0 && (
        <section aria-label={t('Might be spam')} className="mt-3 text-[14.5px]">
          <button
            type="button"
            className="q-w"
            onClick={() =>
              setExpandedSpamRepliesScope((expandedScope) =>
                expandedScope === spamRepliesExpansionScope ? undefined : spamRepliesExpansionScope
              )
            }
            aria-expanded={isSpamRepliesExpanded}
          >
            {isSpamRepliesExpanded
              ? t('Hide likely spam', { defaultValue: 'Hide likely spam' })
              : t('{{count}} more might be spam', {
                  count: spamPartition.hidden.length,
                  defaultValue: '{{count}} more might be spam'
                })}
          </button>
          {isSpamRepliesExpanded && (
            <div className="qm mt-3">
              {spamPartition.hidden.map((reply) =>
                renderReply(
                  reply,
                  false,
                  <button
                    type="button"
                    className="q-w ms-[calc(var(--face)+var(--mg))]"
                    onClick={(clickEvent) => {
                      clickEvent.stopPropagation()
                      markNotSpam(reply.pubkey)
                    }}
                  >
                    {t('Not spam', { defaultValue: 'Not spam' })}
                  </button>
                )
              )}
            </div>
          )}
        </section>
      )}
      {!loading && replies.length === 0 && (
        <p className="qn-to">{t('No replies yet', { defaultValue: 'No replies yet' })}</p>
      )}
      <div ref={bottomRef} />
    </div>
  )
}
