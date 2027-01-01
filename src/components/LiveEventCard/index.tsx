import { useSecondaryPage } from '@/PageManager'
import { Event } from 'nostr-tools'
import { useTranslation } from 'react-i18next'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import { FormattedTimestamp } from '@/components/FormattedTimestamp'
import Image from '@/components/Image'
import { nip19 } from 'nostr-tools'

export default function LiveEventCard({
  event,
  onOpenStream
}: {
  event: Event
  onOpenStream?: (naddr: string, event: Event) => void
}) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()

  const title = event.tags.find((t) => t[0] === 'title')?.[1] || t('Untitled Live Stream')
  const summary = event.tags.find((t) => t[0] === 'summary')?.[1]
  const image = event.tags.find((t) => t[0] === 'image')?.[1]
  const currentParticipants = event.tags.find((t) => t[0] === 'current_participants')?.[1]
  const starts = event.tags.find((t) => t[0] === 'starts')?.[1]
  const dTag = event.tags.find((t) => t[0] === 'd')?.[1] || ''

  // Get relay hints from the event's relays tag
  const relays = event.tags.find((t) => t[0] === 'relays')?.slice(1) || []

  // Create naddr for the live event (NIP-19)
  const naddr = nip19.naddrEncode({
    kind: 30311,
    pubkey: event.pubkey,
    identifier: dTag,
    relays: relays.length > 0 ? relays : ['wss://relay.damus.io']
  })

  const handleOpenStream = () => {
    if (onOpenStream) {
      onOpenStream(naddr, event)
      return
    }
    push(`/live/${naddr}`)
  }

  const start = starts ? parseInt(starts) : NaN
  const watching = Number(currentParticipants)

  return (
    <article className="q-live-item">
      {image && (
        <button
          type="button"
          className="q-live-photo"
          onClick={handleOpenStream}
          tabIndex={-1}
          aria-hidden="true"
        >
          <Image
            image={{ url: image, pubkey: event.pubkey }}
            className="h-full w-full object-cover"
          />
        </button>
      )}
      <h2>
        <button type="button" className="text-start" onClick={handleOpenStream}>
          {title}
        </button>
      </h2>
      <div className="q-by">
        <UserAvatar userId={event.pubkey} size="xSmall" />
        <Username userId={event.pubkey} className="truncate" />
        {watching > 0 && (
          <span>
            {t('{{count}} watching', { count: watching, defaultValue: '{{count}} watching' })}
          </span>
        )}
        {!Number.isNaN(start) && (
          <span>
            {t('Started')} <FormattedTimestamp timestamp={start} />
          </span>
        )}
      </div>
      {summary && <p className="line-clamp-2">{summary}</p>}
    </article>
  )
}
