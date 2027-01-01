import { useSecondaryPage } from '@/PageManager'
import { getStarsFromRelayReviewEvent } from '@/lib/event-metadata'
import { toNote } from '@/lib/link'
import { cn } from '@/lib/utils'
import { NostrEvent } from 'nostr-tools'
import { useMemo } from 'react'
import ContentPreview from '../ContentPreview'
import { FormattedTimestamp } from '../FormattedTimestamp'
import Stars from '../Stars'
import { SimpleUserAvatar } from '../UserAvatar'
import { SimpleUsername } from '../Username'

export default function RelayReviewCard({
  event,
  className
}: {
  event: NostrEvent
  className?: string
}) {
  const { push } = useSecondaryPage()
  const stars = useMemo(() => getStarsFromRelayReviewEvent(event), [event])

  return (
    <div className={cn('q-review', className)} onClick={() => push(toNote(event))}>
      <div className="q-by">
        <SimpleUserAvatar userId={event.pubkey} size="small" />
        <SimpleUsername userId={event.pubkey} className="truncate" skeletonClassName="h-3" />
        <Stars stars={stars} className="[&_svg]:size-3.5" />
        <FormattedTimestamp timestamp={event.created_at} className="shrink-0" short />
      </div>
      <ContentPreview className="qr mt-2 line-clamp-4" event={event} />
    </div>
  )
}
