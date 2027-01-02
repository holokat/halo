import {
  getReplaceableCoordinateFromEvent,
  hasExcessiveHashtags,
  hasExcessiveMentions,
  isMentioningMutedUsers,
  isReplaceableEvent
} from '@/lib/event'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useMuteList } from '@/providers/MuteListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useReply } from '@/providers/ReplyProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import { useSpamPartition } from '@/hooks/useSpamPartition'
import { withoutRepeats } from '@/lib/reply-spam'
import { Event } from 'nostr-tools'
import { useMemo } from 'react'

/** The replies to a note that this person's own filters let through. */
export function useVisibleReplies(event: Event) {
  const { repliesMap } = useReply()
  const { hideUntrustedInteractions, isUserTrustedForInteractions } = useUserTrust()
  const { pubkey } = useNostr()
  const { mutePubkeySet, hasMutedWords } = useMuteList()
  const { hideContentMentioningMutedUsers, maxHashtags, maxMentions } = useContentPolicy()
  const { markedPubkeys } = useSpamFilter()
  const key = isReplaceableEvent(event.kind) ? getReplaceableCoordinateFromEvent(event) : event.id

  const allowed = useMemo(
    () =>
      withoutRepeats(repliesMap.get(key)?.events ?? []).filter((reply) => {
        if (hideUntrustedInteractions && !isUserTrustedForInteractions(reply.pubkey)) return false
        if (mutePubkeySet.has(reply.pubkey)) return false
        if (reply.pubkey !== pubkey && hasMutedWords(reply)) return false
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
      pubkey,
      mutePubkeySet,
      hasMutedWords,
      markedPubkeys,
      hideContentMentioningMutedUsers,
      maxHashtags,
      maxMentions
    ]
  )

  // A reply that waits for a closer look counts already. Only spam is left out.
  const { hidden } = useSpamPartition(allowed)
  return useMemo(() => {
    if (!hidden.length) return allowed
    const hiddenIds = new Set(hidden.map((reply) => reply.id))
    return allowed.filter((reply) => !hiddenIds.has(reply.id))
  }, [allowed, hidden])
}
