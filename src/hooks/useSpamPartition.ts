import { isWritten, partitionSpam, type TSpamPartition } from '@/lib/reply-spam'
import { useNostr } from '@/providers/NostrProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import strangers from '@/services/strangers.service'
import type { Event } from 'nostr-tools'
import { useEffect, useMemo, useSyncExternalStore } from 'react'

const savesData = () =>
  !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData

/** Splits notes into what is shown, what is spam, and what waits a moment for a closer look. */
export function useSpamPartition(
  events: readonly Event[],
  /** Only the first so many authors are looked at, for lists that go on and on. */
  checkCount = Infinity
): TSpamPartition {
  const { pubkey } = useNostr()
  const { enabled, markedPubkeys, safelistedPubkeys } = useSpamFilter()
  const { isVouchedFor } = useUserTrust()
  const version = useSyncExternalStore(strangers.subscribe, strangers.getVersion)

  const unknown = useMemo(() => {
    if (!enabled) return ''
    const authors = events
      .slice(0, checkCount)
      .filter((event) => isWritten(event) && event.pubkey !== pubkey)
      .map((event) => event.pubkey)
      .filter((author) => !isVouchedFor(author) && !safelistedPubkeys.has(author))
    return [...new Set(authors)].join(',')
  }, [enabled, events, checkCount, pubkey, isVouchedFor, safelistedPubkeys])

  useEffect(() => {
    if (!unknown) return
    if (savesData()) void strangers.preload()
    else strangers.want(unknown.split(','))
  }, [unknown])

  return useMemo(() => {
    void version
    const asked = new Set(savesData() ? [] : unknown.split(','))
    return partitionSpam(events, {
      currentPubkey: pubkey,
      enabled,
      markedPubkeys,
      safelistedPubkeys,
      isVouchedFor,
      // Nobody waits for a look that was never asked for.
      isSpammer: (author) => strangers.isSpammer(author) ?? (asked.has(author) ? undefined : false)
    })
  }, [events, pubkey, enabled, markedPubkeys, safelistedPubkeys, isVouchedFor, unknown, version])
}
