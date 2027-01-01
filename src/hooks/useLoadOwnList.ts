import { askRelays, CancelledError } from '@/lib/ask'
import { useNostr } from '@/providers/NostrProvider'
import client from '@/services/client.service'
import { Event } from 'nostr-tools'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * Loads a list right before it is changed. Starting a new list replaces the one somebody may
 * already have, so when it can't be found and too few relays answered, Halo looks again by itself
 * first, and only then asks.
 */
export function useLoadOwnList() {
  const { t } = useTranslation()
  const { pubkey } = useNostr()

  return useCallback(
    async (kind: number, known: Event | null = null) => {
      if (!pubkey) throw new Error(t('You need to login first'))

      const look = async (isRetry: boolean) => {
        const result = await client.findOwnList(pubkey, kind, known, { isRetry })
        if (client.pubkey !== pubkey) throw new CancelledError(t('Cancelled'))
        return result
      }

      let result = await look(false)
      if (!result.event && !result.confirmed) result = await look(true)
      if (result.event || result.confirmed) return result.event

      const found = await askRelays({ result, retry: () => look(true) })
      if (!found || client.pubkey !== pubkey) throw new CancelledError(t('Cancelled'))
      return found.event
    },
    [pubkey, t]
  )
}
