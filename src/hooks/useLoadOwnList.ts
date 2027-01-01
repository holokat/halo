import { useNostr } from '@/providers/NostrProvider'
import client from '@/services/client.service'
import { Event } from 'nostr-tools'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * Loads a list right before it is changed. If it can't be found and the relays did not answer,
 * the person decides, because starting a new list would replace the one they have.
 */
export function useLoadOwnList() {
  const { t } = useTranslation()
  const { pubkey } = useNostr()

  return useCallback(
    async (kind: number, known: Event | null = null) => {
      if (!pubkey) throw new Error(t('You need to login first'))

      const { event, confirmed } = await client.findOwnList(pubkey, kind, known)
      if (client.pubkey !== pubkey) throw new Error(t('Cancelled'))
      if (
        !event &&
        !confirmed &&
        !confirm(
          t('OwnListNotFoundConfirmation', {
            defaultValue:
              'Your relays did not answer, so Halo can’t tell whether you already have this list. Start a new one? If you already have one, choose Cancel, because this would replace it.'
          })
        )
      ) {
        throw new Error(t('Cancelled'))
      }
      return event
    },
    [pubkey, t]
  )
}
