import { cn } from '@/lib/utils'
import { useLowBandwidthMode } from '@/providers/LowBandwidthModeProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import noteStatsService from '@/services/note-stats.service'
import { Event } from 'nostr-tools'
import { useEffect } from 'react'
import BookmarkButton from '../BookmarkButton'
import BookmarkTagManager from '../BookmarkTagManager'
import NoteOptions from '../NoteOptions'
import LikeButton from './LikeButton'
import Likes from './Likes'
import ReplyButton from './ReplyButton'
import RepostButton from './RepostButton'
import ShareButton from './ShareButton'

/** Everything you can do with a note. Counts come first; the rest wait until you look. */
export default function NoteStats({
  event,
  className,
  fetchIfNotExisting = false,
  displayTopLikes = false,
  always = false,
  small = false,
  onReply,
  repliesOpen,
  onTagsChange,
  bookmarkId
}: {
  event: Event
  className?: string
  fetchIfNotExisting?: boolean
  displayTopLikes?: boolean
  always?: boolean
  small?: boolean
  onReply?: (hasReplies: boolean) => void
  repliesOpen?: boolean
  onTagsChange?: () => void
  bookmarkId?: string
}) {
  const { pubkey } = useNostr()
  const { isSmallScreen } = useScreenSize()
  const { lowBandwidthMode } = useLowBandwidthMode()

  useEffect(() => {
    if (!fetchIfNotExisting || lowBandwidthMode) return
    void noteStatsService.fetchNoteStats(event, pubkey)
  }, [event, fetchIfNotExisting, lowBandwidthMode, pubkey])

  const hasShareButton = !small && (!isSmallScreen || always)

  return (
    <>
      {!lowBandwidthMode && displayTopLikes && <Likes event={event} />}
      <div
        className={cn('qa', className)}
        data-always={always}
        onClick={(e) => e.stopPropagation()}
      >
        <ReplyButton event={event} onReply={onReply} expanded={repliesOpen} />
        {!lowBandwidthMode && <LikeButton event={event} />}
        <RepostButton event={event} />
        {hasShareButton && <ShareButton event={event} />}
        <BookmarkButton event={event} />
        {!small && (
          <BookmarkTagManager event={event} onTagsChange={onTagsChange} bookmarkId={bookmarkId} />
        )}
        <NoteOptions event={event} withShare={!hasShareButton} />
      </div>
    </>
  )
}
