import {
  getReplaceableCoordinateFromEvent,
  hasExcessiveHashtags,
  hasExcessiveMentions,
  isMentioningMutedUsers,
  isReplaceableEvent
} from '@/lib/event'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useMuteList } from '@/providers/MuteListProvider'
import { useReply } from '@/providers/ReplyProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import { partitionReplySpam } from '@/lib/reply-spam'
import { useNostr } from '@/providers/NostrProvider'
import nspamService from '@/services/nspam.service'
import { Event } from 'nostr-tools'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'

/** The replies to a note that this person's own filters let through. */
export function useVisibleReplies(event: Event) {
  const { repliesMap } = useReply()
  const { pubkey } = useNostr()
  const { hideUntrustedInteractions, isUserTrustedForInteractions, isUserFollowed } = useUserTrust()
  const { mutePubkeySet } = useMuteList()
  const { hideContentMentioningMutedUsers, maxHashtags, maxMentions } = useContentPolicy()
  const { enabled, markedPubkeys, safelistedPubkeys, personalizationSignature } = useSpamFilter()
  const key = isReplaceableEvent(event.kind) ? getReplaceableCoordinateFromEvent(event) : event.id

  const allowed = useMemo(
    () =>
      (repliesMap.get(key)?.events ?? []).filter((reply) => {
        if (hideUntrustedInteractions && !isUserTrustedForInteractions(reply.pubkey)) return false
        if (mutePubkeySet.has(reply.pubkey)) return false
        if (markedPubkeys.has(reply.pubkey.trim().toLowerCase())) return false
        if (hasExcessiveHashtags(reply, maxHashtags)) return false
        if (hasExcessiveMentions(reply, maxMentions)) return false
        return !(hideContentMentioningMutedUsers && isMentioningMutedUsers(reply, mutePubkeySet))
      }),
    [
      repliesMap,
      key,
      hideUntrustedInteractions,
      isUserTrustedForInteractions,
      mutePubkeySet,
      markedPubkeys,
      hideContentMentioningMutedUsers,
      maxHashtags,
      maxMentions
    ]
  )

  // The thread holds unchecked replies back. Here they show until the check is done, and it only
  // starts once the model is on this device, so the feed never waits for it.
  const [scoreRevision, setScoreRevision] = useState(0)
  const isModelReady = useSyncExternalStore(nspamService.onReady, nspamService.isReady)
  const { hidden, pendingPubkeys } = useMemo(() => {
    void scoreRevision
    return partitionReplySpam(allowed, {
      checkContent: true,
      currentPubkey: pubkey,
      enabled,
      isFollowed: isUserFollowed,
      markedPubkeys,
      safelistedPubkeys,
      signature: personalizationSignature,
      cachedScore: (author, signature) => nspamService.cachedScore(author, signature)
    })
  }, [
    allowed,
    pubkey,
    enabled,
    isUserFollowed,
    markedPubkeys,
    safelistedPubkeys,
    personalizationSignature,
    scoreRevision
  ])

  const pendingKey = pendingPubkeys.join(',')
  useEffect(() => {
    if (!isModelReady || !pendingKey) return
    const controller = new AbortController()
    void Promise.allSettled(
      pendingKey
        .split(',')
        .map((author) =>
          nspamService.scoreAuthor(
            author,
            { markedPubkeys, safelistedPubkeys, signature: personalizationSignature },
            controller.signal
          )
        )
    ).then(() => {
      if (!controller.signal.aborted) setScoreRevision((revision) => revision + 1)
    })
    return () => controller.abort()
  }, [isModelReady, pendingKey, markedPubkeys, safelistedPubkeys, personalizationSignature])

  return useMemo(() => {
    if (!hidden.length) return allowed
    const hiddenIds = new Set(hidden.map((reply) => reply.id))
    return allowed.filter((reply) => !hiddenIds.has(reply.id))
  }, [allowed, hidden])
}
