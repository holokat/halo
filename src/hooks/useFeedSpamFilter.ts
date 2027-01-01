import { hideFeedSpam } from '@/lib/halo-spam'
import { useNostr } from '@/providers/NostrProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import { useCallback } from 'react'
import type { Event } from 'nostr-tools'

/**
 * `checkContent` is off where somebody asked for this exact person or list, such as a profile.
 * People they marked as spam stay hidden either way.
 */
export function useFeedSpamFilter({ checkContent = true }: { checkContent?: boolean } = {}) {
  const { pubkey } = useNostr()
  const { isUserFollowed } = useUserTrust()
  const { enabled, safelistedPubkeys, markedPubkeys } = useSpamFilter()
  return useCallback(
    (event: Event) =>
      hideFeedSpam(event, {
        currentPubkey: pubkey,
        enabled: enabled && checkContent,
        isFollowed: isUserFollowed,
        safelistedPubkeys,
        markedPubkeys
      }),
    [enabled, checkContent, pubkey, isUserFollowed, safelistedPubkeys, markedPubkeys]
  )
}
