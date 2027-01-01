import ParentNotePreview from '@/components/ParentNotePreview'
import { NOTIFICATION_LIST_STYLE } from '@/constants'
import { getEmbeddedPubkeys, getParentBech32Id } from '@/lib/event'
import { toNote } from '@/lib/link'
import { useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { useUserPreferences } from '@/providers/UserPreferencesProvider'
import { Event } from 'nostr-tools'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import Notification from './Notification'

export function MentionNotification({
  notification,
  isNew = false
}: {
  notification: Event
  isNew?: boolean
}) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { pubkey } = useNostr()
  const { notificationListStyle } = useUserPreferences()
  const isMention = useMemo(() => {
    if (!pubkey) return false
    const mentions = getEmbeddedPubkeys(notification)
    return mentions.includes(pubkey)
  }, [pubkey, notification])
  const parentEventId = useMemo(() => getParentBech32Id(notification), [notification])

  return (
    <Notification
      notificationId={notification.id}
      sender={notification.pubkey}
      sentAt={notification.created_at}
      targetEvent={notification}
      middle={
        notificationListStyle === NOTIFICATION_LIST_STYLE.DETAILED &&
        parentEventId && (
          <ParentNotePreview
            eventId={parentEventId}
            onClick={(e) => {
              e.stopPropagation()
              push(toNote(parentEventId))
            }}
          />
        )
      }
      description={
        isMention
          ? t('mentioned you in a note')
          : parentEventId
            ? t('replied', { defaultValue: 'replied' })
            : t('quoted your note')
      }
      isNew={isNew}
      showStats
    />
  )
}
