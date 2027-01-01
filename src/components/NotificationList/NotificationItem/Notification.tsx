import ContentPreview from '@/components/ContentPreview'
import { FormattedTimestamp } from '@/components/FormattedTimestamp'
import NoteStats from '@/components/NoteStats'
import { Skeleton } from '@/components/ui/skeleton'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import { NOTIFICATION_LIST_STYLE } from '@/constants'
import { toNote, toProfile } from '@/lib/link'
import { useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { useNotification } from '@/providers/NotificationProvider'
import { useUserPreferences } from '@/providers/UserPreferencesProvider'
import { NostrEvent } from 'nostr-tools'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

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
  const { pubkey } = useNostr()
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

  return (
    <div
      className="q-news"
      data-unread={unread}
      data-compact={compact}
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
              className="q-w ms-auto shrink-0 py-0"
              onClick={(e) => {
                e.stopPropagation()
                markNotificationAsRead(notificationId)
              }}
            >
              {t('Mark as read')}
            </button>
          )}
        </div>
        {!compact && middle}
        {targetEvent && (
          <button type="button" className="q-news-text" onClick={handleClick}>
            <ContentPreview event={targetEvent} />
          </button>
        )}
        {showStats && targetEvent && !compact && <NoteStats event={targetEvent} small />}
      </div>
    </div>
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
