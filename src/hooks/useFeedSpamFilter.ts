import { isWritten } from '@/lib/reply-spam'
import { useNostr } from '@/providers/NostrProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import strangers from '@/services/strangers.service'
import { useCallback, useSyncExternalStore } from 'react'
import type { Event } from 'nostr-tools'

/**
 * `checkContent` is off where somebody asked for this exact person or list, such as a profile.
 * People they marked as spam stay hidden either way.
 */
export function useFeedSpamFilter({ checkContent = true }: { checkContent?: boolean } = {}) {
  const { pubkey } = useNostr()
  const { isVouchedFor } = useUserTrust()
  const { enabled, safelistedPubkeys, markedPubkeys } = useSpamFilter()
  const version = useSyncExternalStore(strangers.subscribe, strangers.getVersion)
  return useCallback(
    (event: Event) => {
      void version
      const author = event.pubkey.trim().toLowerCase()
      if (author === pubkey || safelistedPubkeys.has(author)) return false
      if (markedPubkeys.has(author)) return true
      // A feed hides without a trace, so people somebody chose to follow are never judged there.
      if (!enabled || !checkContent || !isWritten(event) || isVouchedFor(author)) return false
      strangers.ingest([event])
      strangers.want([author])
      return strangers.isSpammer(author) ?? false
    },
    [enabled, checkContent, pubkey, isVouchedFor, safelistedPubkeys, markedPubkeys, version]
  )
}
