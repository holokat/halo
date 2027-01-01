import { IconCheckmark1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCheckmark1'
import ContentPreview from '@/components/ContentPreview'
import { FormattedTimestamp } from '@/components/FormattedTimestamp'
import MarginWrite from '@/components/Margin/MarginWrite'
import NoteStats from '@/components/NoteStats'
import { Skeleton } from '@/components/ui/skeleton'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import { NOTIFICATION_LIST_STYLE } from '@/constants'
import { useVisibleReplies } from '@/hooks/useVisibleReplies'
import { toNote, toProfile } from '@/lib/link'
import { useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { useNotification } from '@/providers/NotificationProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useUserPreferences } from '@/providers/UserPreferencesProvider'
import { NostrEvent } from 'nostr-tools'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import NotificationActions from './NotificationActions'

export default function Notification({
  notificationId,
  sender,
  sentAt,
  description,
  middle = null,
  targetEvent,
  isNew = false,
  showStats = false
}: {
  notificationId: string
  sender: string
  sentAt: number
  description: React.ReactNode
  middle?: React.ReactNode
  targetEvent?: NostrEvent
  isNew?: boolean
  showStats?: boolean
}) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { pubkey, checkLogin } = useNostr()
  const { isSmallScreen } = useScreenSize()
  const [isWriting, setIsWriting] = useState(false)
  const row = useRef<HTMLDivElement>(null)
  const { isNotificationRead, markNotificationAsRead } = useNotification()
  const { notificationListStyle } = useUserPreferences()
  const unread = useMemo(
    () => isNew && !isNotificationRead(notificationId),
    [isNew, isNotificationRead, notificationId]
  )

  const handleClick = () => {
    markNotificationAsRead(notificationId)
    if (targetEvent) {
      push(toNote(targetEvent.id))
    } else if (pubkey) {
      push(toProfile(pubkey))
    }
  }

  const compact = notificationListStyle === NOTIFICATION_LIST_STYLE.COMPACT
  const isOwn = targetEvent?.pubkey === pubkey

  const reply = () => {
    if (isWriting) setIsWriting(false)
    else void checkLogin(() => setIsWriting(true))
  }
  const stopWriting = () => {
    setIsWriting(false)
    // So the keyboard goes on from this notification, and not from the top of the page.
    row.current
      ?.querySelector<HTMLElement>('[data-act="reply"]')
      ?.focus({ preventScroll: true, focusVisible: false } as FocusOptions)
  }

  const hasFullStats = showStats && !compact
  const actions = targetEvent && !hasFullStats && (
    <NotificationActions
      event={targetEvent}
      isOwn={isOwn}
      isWriting={isWriting}
      onReply={reply}
      onAct={() => markNotificationAsRead(notificationId)}
    />
  )

  return (
    <div
      ref={row}
      className="q-news"
      data-unread={unread}
      data-compact={compact}
      data-said={!!targetEvent && !isOwn}
      data-writing={isWriting}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a, button')) return
        handleClick()
      }}
    >
      <UserAvatar userId={sender} className="q-face shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="qn-who">
          <Username userId={sender} className="qn-name" skeletonClassName="h-4" />
          <span className="flex shrink-0 items-center gap-1.5">{description}</span>
          <FormattedTimestamp timestamp={sentAt} short className="shrink-0" />
          {unread && (
            <button
              type="button"
              className="q-news-read"
              title={t('Mark as read')}
              aria-label={t('Mark as read')}
              onClick={(e) => {
                e.stopPropagation()
                markNotificationAsRead(notificationId)
              }}
            >
              <IconCheckmark1 />
            </button>
          )}
          {!isSmallScreen && actions}
        </div>
        {!compact && middle}
        {targetEvent && (
          <button type="button" className="q-news-text" onClick={handleClick}>
            <ContentPreview event={targetEvent} />
          </button>
        )}
        {targetEvent && !isOwn && !isWriting && <YourReply event={targetEvent} />}
        {hasFullStats && targetEvent && (
          <div onClickCapture={() => markNotificationAsRead(notificationId)}>
            <NoteStats
              event={targetEvent}
              small
              fetchIfNotExisting
              onReply={reply}
              repliesOpen={isWriting}
            />
          </div>
        )}
        {/* A like leaves nothing to answer, so on a phone it stays one short row. */}
        {isSmallScreen && !isOwn && !isWriting && actions}
        {isWriting && targetEvent && <MarginWrite event={targetEvent} onDone={stopWriting} />}
      </div>
    </div>
  )
}

/** What you said back, so you can see that it was sent without opening the conversation. */
function YourReply({ event }: { event: NostrEvent }) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { pubkey } = useNostr()
  const replies = useVisibleReplies(event)
  const yours = replies.findLast((reply) => reply.pubkey === pubkey)
  if (!yours) return null

  return (
    <button
      type="button"
      className="q-news-yours"
      aria-label={t('Your reply', { defaultValue: 'Your reply' })}
      onClick={() => push(toNote(yours.id))}
    >
      <ContentPreview event={yours} />
    </button>
  )
}

export function NotificationSkeleton() {
  return (
    <div className="q-news">
      <Skeleton className="size-[--face] shrink-0 rounded-full" />
      <div className="flex-1">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-3 h-6 w-full" />
      </div>
    </div>
  )
}
