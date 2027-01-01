import { haloSpamDecision } from '@/lib/halo-spam'
import { useNSpamEventPartition } from '@/hooks/useNSpamEventPartition'
import { useNostr } from '@/providers/NostrProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import client from '@/services/client.service'
import { Event } from 'nostr-tools'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

/**
 * Score the post immediately, even when saving data. Only borderline posts by
 * strangers need an additional check against their recent public notes.
 */
export function useTrendingSpamCheck(events: Event[], checkCount: number) {
  const { pubkey } = useNostr()
  const { isUserTrustedForInteractions } = useUserTrust()
  const { enabled, markedPubkeys, safelistedPubkeys, personalizationSignature } = useSpamFilter()
  const isKnown = useCallback(
    (author: string) => !!pubkey && isUserTrustedForInteractions(author),
    [pubkey, isUserTrustedForInteractions]
  )
  const [readyPubkeys, setReadyPubkeys] = useState<ReadonlySet<string>>(new Set())
  const askedRef = useRef(new Set<string>())

  const strangers = useMemo(() => {
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
    if (!enabled || connection?.saveData) return []
    const authors = new Set(
      events
        .slice(0, checkCount)
        .filter((event) => haloSpamDecision(event) === 'review')
        .map((event) => event.pubkey)
    )
    return [...authors].filter((author) => !isKnown(author) && !safelistedPubkeys.has(author))
  }, [enabled, events, checkCount, isKnown, safelistedPubkeys])

  useEffect(() => {
    const unasked = strangers.filter((author) => !askedRef.current.has(author))
    if (!unasked.length) return
    unasked.forEach((author) => askedRef.current.add(author))
    void client
      .loadNotesForSpamCheck(unasked)
      .catch(() => {})
      .then(() => setReadyPubkeys((ready) => new Set([...ready, ...unasked])))
  }, [strangers])

  const checkable = useMemo(
    () =>
      enabled
        ? events.filter(
            (event) =>
              haloSpamDecision(event) === 'hide' ||
              (readyPubkeys.has(event.pubkey) && haloSpamDecision(event) === 'review')
          )
        : [],
    [enabled, events, readyPubkeys]
  )
  const { partition } = useNSpamEventPartition(checkable, {
    currentPubkey: pubkey,
    enabled,
    isFollowed: isKnown,
    markedPubkeys,
    safelistedPubkeys,
    signature: personalizationSignature
  })

  return useMemo(() => {
    const hiddenIds = new Set(partition.hidden.map((event) => event.id))
    return {
      hidden: partition.hidden,
      visible: hiddenIds.size ? events.filter((event) => !hiddenIds.has(event.id)) : events
    }
  }, [events, partition.hidden])
}
