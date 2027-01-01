import { getImetaInfosFromEvent } from '@/lib/event'
import { cn } from '@/lib/utils'
import { Event } from 'nostr-tools'
import { useMemo } from 'react'
import PreviewPhotos from './PreviewPhotos'

export default function PictureNotePreview({
  event,
  className
}: {
  event: Event
  className?: string
}) {
  const photos = useMemo(() => getImetaInfosFromEvent(event), [event])

  return (
    <>
      {event.content.trim() && (
        <span className={cn('pointer-events-none', className)}>{event.content}</span>
      )}{' '}
      <PreviewPhotos photos={photos} />
    </>
  )
}
