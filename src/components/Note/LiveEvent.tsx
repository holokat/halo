import { cn } from '@/lib/utils'
import { getLiveEventMetadataFromEvent } from '@/lib/event-metadata'
import { getLiveStreamNaddr, getLiveStreamTitle, getLiveStreamingUrl } from '@/lib/live-stream'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { usePrimaryPage } from '@/PageManager'
import { Event } from 'nostr-tools'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import Image from '../Image'
import MediaPlayer from '../MediaPlayer'

export default function LiveEvent({ event, className }: { event: Event; className?: string }) {
  const { t } = useTranslation()
  const { navigate } = usePrimaryPage()
  const { autoLoadMedia } = useContentPolicy()
  const metadata = useMemo(() => getLiveEventMetadataFromEvent(event), [event])
  const streamingUrl = useMemo(() => getLiveStreamingUrl(event), [event])
  const naddr = useMemo(() => getLiveStreamNaddr(event), [event])

  const status =
    metadata.status === 'live'
      ? t('Live now', { defaultValue: 'Live now' })
      : metadata.status === 'planned'
        ? t('Not started yet', { defaultValue: 'Not started yet' })
        : t('Ended', { defaultValue: 'Ended' })

  return (
    <div className={cn('q-embed', className)}>
      {streamingUrl ? (
        <MediaPlayer
          src={streamingUrl}
          className="mb-4 aspect-video w-full overflow-hidden rounded-lg"
          mustLoad={autoLoadMedia}
        />
      ) : (
        metadata.image &&
        autoLoadMedia && (
          <Image
            image={{ url: metadata.image, pubkey: event.pubkey }}
            className="q-embed-photo"
            hideIfError
          />
        )
      )}
      <div className="q-title-sm line-clamp-2">
        {metadata.title || getLiveStreamTitle(event, t('Untitled Live Stream'))}
      </div>
      {metadata.summary && <p className="line-clamp-3">{metadata.summary}</p>}
      <div className="q-row">
        <span>{status}</span>
        {naddr && (
          <button
            type="button"
            className="q-word"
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
            {t('Open stream')}
          </button>
        )}
      </div>
    </div>
  )
}
