import LikeButton from '@/components/NoteStats/LikeButton'
import ReplyButton from '@/components/NoteStats/ReplyButton'
import RepostButton from '@/components/NoteStats/RepostButton'
import { useLowBandwidthMode } from '@/providers/LowBandwidthModeProvider'
import { useNostr } from '@/providers/NostrProvider'
import noteStatsService from '@/services/note-stats.service'
import { Event } from 'nostr-tools'
import { useEffect } from 'react'

/** Answer, react to or repost a note without leaving Notifications. */
export default function NotificationActions({
  event,
  isOwn,
  isWriting,
  onReply,
  onAct
}: {
  event: Event
  /** Somebody reacted to your own note, which you don't need to like yourself. */
  isOwn: boolean
  isWriting: boolean
  onReply: () => void
  /** Doing something about a notification means it has been read. */
  onAct: () => void
}) {
  const { pubkey } = useNostr()
  const { lowBandwidthMode } = useLowBandwidthMode()

  // Without this, a note liked earlier would look as if it wasn't.
  useEffect(() => {
    if (lowBandwidthMode) return
    void noteStatsService.fetchNoteStats(event, pubkey).catch(() => undefined)
  }, [event, lowBandwidthMode, pubkey])

  return (
    <div
      className="qa q-news-acts"
      data-own={isOwn}
      onClickCapture={onAct}
      onClick={(e) => e.stopPropagation()}
    >
      <ReplyButton event={event} onReply={onReply} expanded={isWriting} />
      {!isOwn && !lowBandwidthMode && <LikeButton event={event} />}
      <RepostButton event={event} />
    </div>
  )
}
