import { RefreshButton } from '@/components/RefreshButton'
import { SettingsLayout } from '@/components/Settings'
import { useOptionalNostr } from '@/providers/NostrProvider'
import scheduledPostsService, {
  getScheduledPostRetryDelaySeconds,
  scheduledPostsChangedEventName,
  TScheduledPost
} from '@/services/scheduled-posts.service'
import dayjs from 'dayjs'
import { forwardRef, useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

const CLOCK_REFRESH_INTERVAL_MS = 15_000

function formatDateTime(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(timestamp * 1000)
}

function formatDuration(seconds: number) {
  const value = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(value / 3600)
  const minutes = Math.floor((value % 3600) / 60)
  if (hours > 0) {
    return `${hours}h ${minutes}m`
  }
  if (minutes > 0) {
    return `${minutes}m`
  }
  return '<1m'
}

function truncateText(value: string, maxLength = 180) {
  const trimmed = value.trim()
  if (trimmed.length <= maxLength) return trimmed
  return `${trimmed.slice(0, maxLength).trimEnd()}…`
}

const ScheduledPostsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()
  const nostr = useOptionalNostr()
  const account = nostr?.account ?? null
  const [items, setItems] = useState<TScheduledPost[]>([])
  const [now, setNow] = useState(() => dayjs().unix())
  const [cancellingIds, setCancellingIds] = useState<Set<string>>(new Set())
  const [cancellingAll, setCancellingAll] = useState(false)

  const refresh = useCallback(() => {
    setItems(scheduledPostsService.getScheduledPosts())
  }, [])

  useEffect(() => {
    refresh()

    const handleChange = () => refresh()
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refresh()
      }
    }

    window.addEventListener(scheduledPostsChangedEventName, handleChange)
    window.addEventListener('focus', handleChange)
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.removeEventListener(scheduledPostsChangedEventName, handleChange)
      window.removeEventListener('focus', handleChange)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [refresh])

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setNow(dayjs().unix())
    }, CLOCK_REFRESH_INTERVAL_MS)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [])

  const queue = useMemo(() => {
    if (!account?.pubkey) return []
    return items.filter((item) => item.accountPubkey === account.pubkey)
  }, [account?.pubkey, items])

  const handleManualRefresh = useCallback(() => {
    refresh()
    setNow(dayjs().unix())
  }, [refresh])

  const handleCancel = useCallback(
    (item: TScheduledPost) => {
      setCancellingIds((prev) => new Set(prev).add(item.id))
      try {
        scheduledPostsService.removeScheduledPost(item.id)
        toast.success(
          t('Scheduled note cancelled', {
            defaultValue: 'Scheduled note cancelled'
          })
        )
      } finally {
        setCancellingIds((prev) => {
          const next = new Set(prev)
          next.delete(item.id)
          return next
        })
      }
    },
    [t]
  )

  const handleCancelAll = useCallback(() => {
    if (!account?.pubkey || queue.length === 0) return

    setCancellingAll(true)
    try {
      scheduledPostsService.removeScheduledPostsForAccount(account.pubkey)
      toast.success(
        t('Cancelled {{count}} scheduled notes', {
          count: queue.length,
          defaultValue: 'Cancelled {{count}} scheduled notes'
        })
      )
    } finally {
      setCancellingAll(false)
    }
  }, [account?.pubkey, queue.length, t])

  return (
    <SettingsLayout
      ref={ref}
      index={index}
      page="scheduled"
      title={t('Scheduled posts', { defaultValue: 'Scheduled posts' })}
      controls={<RefreshButton onClick={handleManualRefresh} />}
    >
      <p className="text-muted-foreground">
        {t(
          'Scheduled notes are sent from this browser while this account is active. If Halo is closed, notes will send next time it is opened.',
          {
            defaultValue:
              'Scheduled notes are sent from this browser while this account is active. If Halo is closed, notes will send next time it is opened.'
          }
        )}
      </p>
      {!account?.pubkey ? (
        <div className="q-end">
          {t('Log in with a signing account to manage scheduled notes.', {
            defaultValue: 'Log in with a signing account to manage scheduled notes.'
          })}
        </div>
      ) : queue.length === 0 ? (
        <div className="q-end">
          {t('No scheduled notes for this account.', {
            defaultValue: 'No scheduled notes for this account.'
          })}
        </div>
      ) : (
        <>
          {queue.map((item) => {
            const retryAt = item.lastAttemptAt
              ? item.lastAttemptAt + getScheduledPostRetryDelaySeconds(item.attempts)
              : null
            const wait = (retryAt ?? item.scheduledFor) - now
            const preview = truncateText(item.payload.text || '')
            const status =
              retryAt !== null
                ? wait > 0
                  ? t('Retry in {{time}}', {
                      time: formatDuration(wait),
                      defaultValue: 'Retry in {{time}}'
                    })
                  : t('Retrying now', { defaultValue: 'Retrying now' })
                : wait > 0
                  ? t('Publishes in {{time}}', {
                      time: formatDuration(wait),
                      defaultValue: 'Publishes in {{time}}'
                    })
                  : t('Publishing soon', { defaultValue: 'Publishing soon' })

            return (
              <article key={item.id} className="py-6">
                <div className="qn-who">
                  <span className="qn-name">{formatDateTime(item.scheduledFor)}</span>
                  <span>
                    {[
                      status,
                      item.payload.isPoll && t('Poll', { defaultValue: 'Poll' }),
                      item.payload.parentEvent && t('Reply', { defaultValue: 'Reply' })
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </div>
                <p className="qr mt-1 break-words">
                  {preview ||
                    (item.payload.images.length > 0 &&
                      t('{{count}} image(s) attached', {
                        count: item.payload.images.length,
                        defaultValue: '{{count}} image(s) attached'
                      }))}
                </p>
                {item.lastError && (
                  <p className="mt-2 line-clamp-2 text-destructive" role="alert">
                    {item.lastError}
                  </p>
                )}
                <button
                  type="button"
                  className="q-w mt-1"
                  disabled={cancellingIds.has(item.id)}
                  onClick={() => handleCancel(item)}
                >
                  {t('Cancel this note', { defaultValue: 'Cancel this note' })}
                </button>
              </article>
            )
          })}
          {queue.length > 1 && (
            <button
              type="button"
              className="q-word"
              disabled={cancellingAll}
              onClick={handleCancelAll}
            >
              {t('Cancel all', { defaultValue: 'Cancel all' })}
            </button>
          )}
        </>
      )}
    </SettingsLayout>
  )
})

ScheduledPostsPage.displayName = 'ScheduledPostsPage'

export default ScheduledPostsPage
