import { useSecondaryPage } from '@/PageManager'
import { Skeleton } from '@/components/ui/skeleton'
import { isMentioningMutedUsers } from '@/lib/event'
import { toNote } from '@/lib/link'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useMuteList } from '@/providers/MuteListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { Event } from 'nostr-tools'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Content from '../Content'
import { FormattedTimestamp } from '../FormattedTimestamp'
import MarginWrite from '../Margin/MarginWrite'
import NoteStats from '../NoteStats'
import ParentNotePreview from '../ParentNotePreview'
import UserAvatar from '../UserAvatar'
import Username from '../Username'

export default function ReplyNote({
  event,
  parentEventId,
  onClickParent = () => {},
  onClick,
  highlight = false,
  isPinned = false,
  preview = false
}: {
  event: Event
  parentEventId?: string
  onClickParent?: () => void
  onClick?: () => void
  highlight?: boolean
  isPinned?: boolean
  /** The one reply shown before a conversation is opened. */
  preview?: boolean
}) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { checkLogin } = useNostr()
  const { mutePubkeySet } = useMuteList()
  const { hideContentMentioningMutedUsers } = useContentPolicy()
  const [showMuted, setShowMuted] = useState(false)
  const [writing, setWriting] = useState(false)
  const show = useMemo(() => {
    if (showMuted) {
      return true
    }
    if (mutePubkeySet.has(event.pubkey)) {
      return false
    }
    if (hideContentMentioningMutedUsers && isMentioningMutedUsers(event, mutePubkeySet)) {
      return false
    }
    return true
  }, [showMuted, mutePubkeySet, event, hideContentMentioningMutedUsers])

  return (
    <div
      className="qm-r"
      data-hot={highlight}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button, a, form')) return
        if (!window.getSelection()?.isCollapsed) return
        e.stopPropagation()
        if (onClick) onClick()
        else push(toNote(event))
      }}
    >
      <UserAvatar userId={event.pubkey} className="q-face size-[--face]" />
      <div className="min-w-0">
        <div className="qm-n">
          <Username userId={event.pubkey} className="qn-name" skeletonClassName="h-3" />
          {parentEventId && (
            <ParentNotePreview
              brief
              eventId={parentEventId}
              onClick={(e) => {
                e.stopPropagation()
                onClickParent()
              }}
            />
          )}
          <FormattedTimestamp timestamp={event.created_at} className="shrink-0" short />
          {isPinned && <span className="shrink-0">{t('Pinned')}</span>}
        </div>
        {show ? (
          <div className="qm-t">
            <Content event={event} clip />
          </div>
        ) : (
          <button type="button" className="q-w" onClick={() => setShowMuted(true)}>
            {t('Temporarily display this reply')}
          </button>
        )}
        {show && !preview && (
          <NoteStats event={event} small onReply={() => void checkLogin(() => setWriting(true))} />
        )}
        {writing && <MarginWrite event={event} onDone={() => setWriting(false)} />}
      </div>
    </div>
  )
}

export function ReplyNoteSkeleton() {
  return (
    <div className="qm-r">
      <Skeleton className="size-[--face] rounded-full" />
      <div className="grid content-start gap-2 pt-1">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  )
}
