import { useLiveStreamPresence } from '@/hooks/useLiveStreamPresence'
import { getLiveStreamTitle } from '@/lib/live-stream'
import { cn } from '@/lib/utils'
import { usePrimaryPage } from '@/PageManager'
import { useTranslation } from 'react-i18next'

export default function LiveStreamPresenceBadge({
  pubkey,
  className
}: {
  pubkey: string
  className?: string
}) {
  const { t } = useTranslation()
  const { navigate } = usePrimaryPage()
  const { event, naddr, isLive } = useLiveStreamPresence(pubkey)

  if (!isLive || !event || !naddr) return null

  return (
    <button
      type="button"
      className={cn('shrink-0 text-primary', className)}
      title={t('Open live stream')}
      aria-label={t('Open live stream')}
      onClick={(e) => {
        e.stopPropagation()
        navigate('livestreams', {
          streamToOpen: {
            naddr,
            event,
            title: getLiveStreamTitle(event, t('Live Stream')),
            openedAt: Date.now()
          }
        })
      }}
    >
      {t('Live now', { defaultValue: 'Live now' })}
    </button>
  )
}
