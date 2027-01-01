import { useNostr } from '@/providers/NostrProvider'
import { usePinList } from '@/providers/PinListProvider'
import { NostrEvent } from 'nostr-tools'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function PinnedButton({ event }: { event: NostrEvent }) {
  const { t } = useTranslation()
  const { pubkey } = useNostr()
  const { unpin } = usePinList()
  const [unpinning, setUnpinning] = useState(false)

  if (event.pubkey !== pubkey) {
    return <span>{t('Pinned')}</span>
  }

  return (
    <button
      type="button"
      className="group/pin hover:text-foreground"
      onClick={(e) => {
        e.stopPropagation()
        setUnpinning(true)
        unpin(event).finally(() => setUnpinning(false))
      }}
      disabled={unpinning}
      aria-label={t('Unpin')}
    >
      <span className="group-hover/pin:hidden">{t('Pinned')}</span>
      <span className="hidden group-hover/pin:inline">{t('Unpin')}</span>
    </button>
  )
}
