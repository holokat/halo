import { getLiveEventMetadataFromEvent } from '@/lib/event-metadata'
import { getLiveStreamNaddr, getLiveStreamTitle, getLiveStreamingUrl } from '@/lib/live-stream'
import { cn } from '@/lib/utils'
import { usePrimaryPage } from '@/PageManager'
import { Event } from 'nostr-tools'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import Image from '../Image'
import MediaPlayer from '../MediaPlayer'
import UserAvatar from '../UserAvatar'
import Username from '../Username'

export function EmbeddedLiveStream({
  event,
  noteId,
  className
}: {
  event: Event
  noteId: string
  className?: string
}) {
  const { t } = useTranslation()
  const { navigate } = usePrimaryPage()
  const metadata = useMemo(() => getLiveEventMetadataFromEvent(event), [event])
  const streamingUrl = useMemo(() => getLiveStreamingUrl(event), [event])
  const naddr = useMemo(() => {
    if (noteId.startsWith('naddr1')) return noteId
    return getLiveStreamNaddr(event)
  }, [event, noteId])

  return (
    <div className={cn('q-embed', className)} onClick={(e) => e.stopPropagation()}>
      {streamingUrl ? (
        <MediaPlayer
          src={streamingUrl}
          className="mb-4 aspect-video w-full overflow-hidden rounded-lg"
          mustLoad
        />
      ) : metadata.image ? (
        <Image
          image={{ url: metadata.image, pubkey: event.pubkey }}
          className="q-embed-photo"
          hideIfError
        />
      ) : null}
      <div className="q-title-sm line-clamp-2">
        {metadata.title || getLiveStreamTitle(event, t('Untitled Live Stream'))}
      </div>
      {metadata.summary && <p className="line-clamp-2">{metadata.summary}</p>}
      <div className="q-row">
        <span className="q-by">
          <UserAvatar userId={event.pubkey} size="xSmall" />
          <Username userId={event.pubkey} className="truncate" />
        </span>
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
