import { getImetaInfosFromEvent } from '@/lib/event'
import { cn } from '@/lib/utils'
import { Event } from 'nostr-tools'
import { useMemo } from 'react'
import PreviewMedia from './PreviewMedia'

export default function VideoNotePreview({
  event,
  className
}: {
  event: Event
  className?: string
}) {
  const videos = useMemo(() => {
    const url = event.tags.find((tag) => tag[0] === 'url')?.[1]
    const info = getImetaInfosFromEvent(event)[0] ?? (url && { url, pubkey: event.pubkey })
    // The other addresses are the same video in other sizes.
    return info ? [{ ...info, mimeType: info.mimeType ?? 'video/mp4' }] : []
  }, [event])
  const words =
    event.content.trim() || event.tags.find((tag) => tag[0] === 'title')?.[1]?.trim() || ''

  return (
    <>
      {words && <span className={cn('pointer-events-none', className)}>{words}</span>}{' '}
      <PreviewMedia items={videos} />
    </>
  )
}
