import { MAX_PINNED_NOTES } from '@/constants'
import { buildETag, createPinListDraftEvent } from '@/lib/draft-event'
import { getPinnedEventHexIdSetFromPinListEvent } from '@/lib/event-metadata'
import { useLoadOwnList } from '@/hooks/useLoadOwnList'
import { Event, kinds } from 'nostr-tools'
import { createContext, useContext, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useNostr } from '@/providers/NostrProvider'

type TPinListContext = {
  pinnedEventHexIdSet: Set<string>
  pin: (event: Event) => Promise<void>
  unpin: (event: Event) => Promise<void>
}

const PinListContext = createContext<TPinListContext | undefined>(undefined)

export const usePinList = () => {
  const context = useContext(PinListContext)
  if (!context) {
    throw new Error('usePinList must be used within a PinListProvider')
  }
  return context
}

export function PinListProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation()
  const { pubkey: accountPubkey, pinListEvent, publish, updatePinListEvent } = useNostr()
  const loadOwnList = useLoadOwnList()
  const pinnedEventHexIdSet = useMemo(
    () => getPinnedEventHexIdSetFromPinListEvent(pinListEvent),
    [pinListEvent]
  )

  const pin = async (event: Event) => {
    if (!accountPubkey) {
      toast.error(t('You need to login first'))
      return
    }

    if (event.kind !== kinds.ShortTextNote || event.pubkey !== accountPubkey) {
      toast.error(t('Can only pin your own text notes'))
      return
    }

    const _pin = async () => {
      try {
        const pinListEvent = await loadOwnList(kinds.Pinlist)
        const currentTags = pinListEvent?.tags || []

        if (currentTags.some((tag) => tag[0] === 'e' && tag[1] === event.id)) {
          return
        }

        let newTags = [...currentTags, buildETag(event.id, event.pubkey)]
        const eTagCount = newTags.filter((tag) => tag[0] === 'e').length
        if (eTagCount > MAX_PINNED_NOTES) {
          let removed = 0
          const needRemove = eTagCount - MAX_PINNED_NOTES
          newTags = newTags.filter((tag) => {
            if (tag[0] === 'e' && removed < needRemove) {
              removed += 1
              return false
            }
            return true
          })
        }

        const newPinListDraftEvent = createPinListDraftEvent(newTags, pinListEvent?.content)
        const newPinListEvent = await publish(newPinListDraftEvent)
        await updatePinListEvent(newPinListEvent)
      } catch (error) {
        console.error('Error pinning note:', error)
        throw error
      }
    }

    toast.promise(_pin(), {
      loading: t('Pinning...'),
      success: t('Pinned!'),
      error: (err) => t('Failed to pin: {{error}}', { error: err?.message || String(err) })
    })
  }

  const unpin = async (event: Event) => {
    if (!accountPubkey) {
      toast.error(t('You need to login first'))
      return
    }

    if (event.kind !== kinds.ShortTextNote || event.pubkey !== accountPubkey) {
      toast.error(t('Can only unpin your own text notes'))
      return
    }

    const _unpin = async () => {
      try {
        const pinListEvent = await loadOwnList(kinds.Pinlist)
        if (!pinListEvent) {
          return
        }

        const newTags = pinListEvent.tags.filter((tag) => tag[0] !== 'e' || tag[1] !== event.id)
        if (newTags.length === pinListEvent.tags.length) {
          return
        }

        const newPinListDraftEvent = createPinListDraftEvent(newTags, pinListEvent.content)
        const newPinListEvent = await publish(newPinListDraftEvent)
        await updatePinListEvent(newPinListEvent)
      } catch (error) {
        console.error('Error unpinning note:', error)
        throw error
      }
    }

    toast.promise(_unpin(), {
      loading: t('Unpinning...'),
      success: t('Unpinned!'),
      error: (err) => t('Failed to unpin: {{error}}', { error: err?.message || String(err) })
    })
  }

  return (
    <PinListContext.Provider
      value={{
        pinnedEventHexIdSet,
        pin,
        unpin
      }}
    >
      {children}
    </PinListContext.Provider>
  )
}
