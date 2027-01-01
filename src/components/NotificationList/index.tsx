import { PullToRefreshIndicator } from '@/components/icons/PullToRefreshIndicator'
import { BIG_RELAY_URLS, ExtendedKind, NOTIFICATION_LIST_STYLE } from '@/constants'
import { compareEvents } from '@/lib/event'
import { useNSpamEventPartition } from '@/hooks/useNSpamEventPartition'
import { usePrimaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { useNotification } from '@/providers/NotificationProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useMuteList } from '@/providers/MuteListProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import { useUserPreferences } from '@/providers/UserPreferencesProvider'
import client from '@/services/client.service'
import indexedDb from '@/services/indexed-db.service'
import noteStatsService from '@/services/note-stats.service'
import { TNotificationType } from '@/types'
import dayjs from 'dayjs'
import { NostrEvent, kinds, matchFilter } from 'nostr-tools'
import { IconArrowRotateRightLeft as RefreshCw } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowRotateRightLeft'
import { IconShieldCrossed as ShieldAlert } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconShieldCrossed'
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState
} from 'react'
import { useTranslation } from 'react-i18next'
import PullToRefresh from 'react-simple-pull-to-refresh'
import Tabs from '../Tabs'
import { NotificationItem } from './NotificationItem'
import { NotificationSkeleton } from './NotificationItem/Notification'
import { onAskedForLatest } from '@/lib/joy'
import { isTouchDevice } from '@/lib/utils'
import { RefreshButton } from '../RefreshButton'
import { Button } from '../ui/button'

const LIMIT = 100
const SHOW_COUNT = 30
const INBOX_LOOKUP_LIMIT_MS = 3000
/** Looking up everyone you follow can take a while; say who is being held back before that. */
const NETWORK_WAIT_MS = 2500

/** Where other people send this account's notifications; none when that can't be found quickly. */
async function getInboxRelayUrls(pubkey: string): Promise<string[]> {
  const lookup = client.fetchRelayList(pubkey).then(
    ({ read }) => read.slice(0, 5),
    () => []
  )
  const limit = new Promise<string[]>((resolve) =>
    setTimeout(() => resolve([]), INBOX_LOOKUP_LIMIT_MS)
  )
  return Promise.race([lookup, limit])
}

const NotificationList = forwardRef(({ isInDeckView = false }: { isInDeckView?: boolean }, ref) => {
  const { t } = useTranslation()
  const { current, display } = usePrimaryPage()
  const active = useMemo(() => current === 'notifications' && display, [current, display])
  const { pubkey } = useNostr()
  const { getNotificationsSeenAt } = useNotification()
  const { notificationListStyle } = useUserPreferences()
  const {
    enabled: spamFilterEnabled,
    markedPubkeys,
    safelistedPubkeys,
    personalizationSignature
  } = useSpamFilter()
  const {
    isUserFollowed,
    isUserTrustedForInteractions,
    hideUntrustedNotifications,
    isNetworkKnown
  } = useUserTrust()
  const { mutePubkeySet } = useMuteList()
  const [showsEveryone, setShowsEveryone] = useState(false)
  const [failed, setFailed] = useState(false)
  const shownFor = useRef('')
  const [notificationType, setNotificationType] = useState<TNotificationType>('all')
  const [lastReadTime, setLastReadTime] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [timelineKey, setTimelineKey] = useState<string | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [notifications, setNotifications] = useState<NostrEvent[]>([])
  const [showCount, setShowCount] = useState(SHOW_COUNT)
  const [until, setUntil] = useState<number | undefined>(dayjs().unix())
  const supportTouch = useMemo(() => isTouchDevice(), [])
  const topRef = useRef<HTMLDivElement | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const filterKinds = useMemo(() => {
    switch (notificationType) {
      case 'mentions':
        return [
          kinds.ShortTextNote,
          ExtendedKind.COMMENT,
          ExtendedKind.VOICE_COMMENT,
          ExtendedKind.POLL
        ]
      case 'reactions':
        return [kinds.Reaction, kinds.Repost, ExtendedKind.POLL_RESPONSE]
      default:
        return [
          kinds.ShortTextNote,
          kinds.Repost,
          kinds.Reaction,
          ExtendedKind.COMMENT,
          ExtendedKind.POLL_RESPONSE,
          ExtendedKind.VOICE_COMMENT,
          ExtendedKind.POLL
        ]
    }
  }, [notificationType])
  const {
    partition: spamPartition,
    retry: retrySpamScoring,
    scoringError: spamScoringError
  } = useNSpamEventPartition(notifications, {
    currentPubkey: pubkey,
    enabled: spamFilterEnabled,
    isFollowed: isUserFollowed,
    markedPubkeys,
    safelistedPubkeys,
    signature: personalizationSignature
  })
  /** People outside your network wait behind one line, which says how many there are. */
  const [inNetwork, strangers] = useMemo(() => {
    if (!hideUntrustedNotifications) return [spamPartition.visible, []]
    const known: NostrEvent[] = []
    const unknown: NostrEvent[] = []
    spamPartition.visible.forEach((event) => {
      if (isUserTrustedForInteractions(event.pubkey)) known.push(event)
      else if (!mutePubkeySet.has(event.pubkey)) unknown.push(event)
    })
    return [known, unknown]
  }, [
    spamPartition.visible,
    hideUntrustedNotifications,
    isUserTrustedForInteractions,
    mutePubkeySet
  ])
  const visibleNotifications = useMemo(
    () => (showsEveryone ? spamPartition.visible : inNetwork).slice(0, showCount),
    [spamPartition.visible, inNetwork, showsEveryone, showCount]
  )
  const [waitedEnough, setWaitedEnough] = useState(false)
  const isWaitingForNetwork =
    hideUntrustedNotifications && !isNetworkKnown && !waitedEnough && strangers.length > 0
  useEffect(() => {
    if (!isWaitingForNetwork) return
    const timer = setTimeout(() => setWaitedEnough(true), NETWORK_WAIT_MS)
    return () => clearTimeout(timer)
  }, [isWaitingForNetwork])
  useImperativeHandle(
    ref,
    () => ({
      refresh: () => {
        if (loading) return
        setRefreshCount((count) => count + 1)
      }
    }),
    [loading]
  )

  const handleNewEvent = useCallback(
    (event: NostrEvent) => {
      if (event.pubkey === pubkey) return
      setNotifications((oldEvents) => {
        const index = oldEvents.findIndex((oldEvent) => compareEvents(oldEvent, event) <= 0)
        if (index !== -1 && oldEvents[index].id === event.id) {
          return oldEvents
        }

        noteStatsService.updateNoteStatsByEvents([event])
        if (index === -1) {
          return [...oldEvents, event]
        }
        return [...oldEvents.slice(0, index), event, ...oldEvents.slice(index)]
      })
    },
    [pubkey]
  )

  useEffect(() => {
    if (current !== 'notifications') return

    if (!pubkey) {
      setUntil(undefined)
      return
    }

    const init = async () => {
      setLoading(true)
      setFailed(false)
      // Coming back keeps what was on the page; only another account or tab starts from nothing.
      const showing = `${pubkey}:${notificationType}`
      if (shownFor.current !== showing) {
        setNotifications([])
        setShowCount(SHOW_COUNT)
        if (!shownFor.current.startsWith(pubkey)) setShowsEveryone(false)
        shownFor.current = showing
      }
      setLastReadTime(getNotificationsSeenAt())
      const inbox = await getInboxRelayUrls(pubkey)
      const filter = { '#p': [pubkey], kinds: filterKinds, limit: LIMIT }
      const savedKey = `notifications:${showing}`

      const { closer, timelineKey } = await client.subscribeTimeline(
        // The big relays are asked too: someone's own relays can be slow, or gone.
        [inbox, BIG_RELAY_URLS.filter((url) => !inbox.includes(url))]
          .filter((urls) => urls.length > 0)
          .map((urls) => ({ urls, filter })),
        {
          onEvents: (events, eosed) => {
            if (events.length > 0) {
              setNotifications(events.filter((event) => event.pubkey !== pubkey))
            }
            if (eosed) {
              setLoading(false)
              setUntil(events.length > 0 ? events[events.length - 1].created_at - 1 : undefined)
              noteStatsService.updateNoteStatsByEvents(events)
              if (events.length > 0) void indexedDb.putRecentFeed(savedKey, events.slice(0, LIMIT))
            }
          },
          onNew: (event) => {
            handleNewEvent(event)
          }
        },
        { recentFeedKey: savedKey }
      )
      setTimelineKey(timelineKey)
      return closer
    }

    const promise = init().catch((error) => {
      console.error('Could not load notifications:', error)
      setLoading(false)
      setFailed(true)
      return undefined
    })
    return () => {
      promise.then((closer) => closer?.())
    }
  }, [pubkey, refreshCount, filterKinds, current])

  useEffect(() => {
    if (!active || !pubkey) return

    const handler = (data: Event) => {
      const customEvent = data as CustomEvent<NostrEvent>
      const evt = customEvent.detail
      if (
        matchFilter(
          {
            kinds: filterKinds,
            '#p': [pubkey]
          },
          evt
        )
      ) {
        handleNewEvent(evt)
      }
    }

    client.addEventListener('newEvent', handler)
    return () => {
      client.removeEventListener('newEvent', handler)
    }
  }, [pubkey, active, filterKinds, handleNewEvent])

  useEffect(() => {
    const options = {
      root: null,
      rootMargin: '1000px 0px',
      threshold: 1
    }

    const loadMore = async () => {
      if (showCount < notifications.length) {
        setShowCount((count) => count + SHOW_COUNT)
        // preload more
        if (notifications.length - showCount > LIMIT / 2) {
          return
        }
      }

      if (!pubkey || !timelineKey || !until || loading) return
      setLoading(true)
      const newNotifications = await client.loadMoreTimeline(timelineKey, until, LIMIT)
      setLoading(false)
      if (newNotifications.length === 0) {
        setUntil(undefined)
        return
      }

      if (newNotifications.length > 0) {
        setNotifications((oldNotifications) => [
          ...oldNotifications,
          ...newNotifications.filter((event) => event.pubkey !== pubkey)
        ])
      }

      setUntil(newNotifications[newNotifications.length - 1].created_at - 1)
    }

    const observerInstance = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        loadMore()
      }
    }, options)

    const currentBottomRef = bottomRef.current

    if (currentBottomRef) {
      observerInstance.observe(currentBottomRef)
    }

    return () => {
      if (observerInstance && currentBottomRef) {
        observerInstance.unobserve(currentBottomRef)
      }
    }
  }, [pubkey, timelineKey, until, loading, showCount, notifications])

  const refresh = () => {
    topRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' })
    setTimeout(() => {
      setRefreshCount((count) => count + 1)
    }, 500)
  }

  const refreshRef = useRef(refresh)
  refreshRef.current = refresh
  useEffect(
    () =>
      onAskedForLatest(() => {
        if (active) refreshRef.current()
      }),
    [active]
  )

  const list = (
    <div className="pt-4">
      {strangers.length > 0 && !isWaitingForNetwork && (
        <div className="q-end pb-6 pt-0">
          {showsEveryone
            ? t('Showing everyone.', { defaultValue: 'Showing everyone.' })
            : t('{{count}} from people outside your network.', {
                count: strangers.length,
                defaultValue: '{{count}} from people outside your network.'
              })}{' '}
          <button
            type="button"
            className="q-word"
            onClick={() => setShowsEveryone((everyone) => !everyone)}
          >
            {showsEveryone
              ? t('Only people you trust', { defaultValue: 'Only people you trust' })
              : t('Show them', { defaultValue: 'Show them' })}
          </button>
        </div>
      )}
      {visibleNotifications.map((notification) => (
        <NotificationItem
          key={notification.id}
          notification={notification}
          isNew={notification.created_at > lastReadTime}
          fromAnyone={showsEveryone}
        />
      ))}
      {spamScoringError && spamPartition.pending.length > 0 && (
        <div className="q-end pb-0" role="status">
          {t('Some notifications could not be checked for spam.', {
            defaultValue: 'Some notifications could not be checked for spam.'
          })}{' '}
          <button type="button" className="q-word" onClick={retrySpamScoring}>
            {t('Try again', { defaultValue: 'Try again' })}
          </button>
        </div>
      )}
      <div>
        {failed ? (
          <div className="q-end" role="status">
            {t('Your notifications didn’t load.', {
              defaultValue: 'Your notifications didn’t load.'
            })}{' '}
            <button
              type="button"
              className="q-word"
              onClick={() => setRefreshCount((count) => count + 1)}
            >
              {t('Try again', { defaultValue: 'Try again' })}
            </button>
          </div>
        ) : until ||
          loading ||
          isWaitingForNetwork ||
          (spamPartition.pending.length > 0 && !spamScoringError) ? (
          <div ref={bottomRef}>
            <NotificationSkeleton />
          </div>
        ) : (
          <div className="q-end">
            {visibleNotifications.length > 0
              ? t('That’s everything.', { defaultValue: 'That’s everything.' })
              : t('Nothing from people you trust yet.', {
                  defaultValue: 'Nothing from people you trust yet.'
                })}
          </div>
        )}
      </div>
    </div>
  )

  return (
    <div>
      <Tabs
        value={notificationType}
        tabs={[
          { value: 'all', label: 'All' },
          { value: 'mentions', label: 'Mentions' },
          { value: 'reactions', label: 'Reactions' }
        ]}
        onTabChange={(type) => {
          setShowCount(SHOW_COUNT)
          setNotificationType(type as TNotificationType)
        }}
        options={!supportTouch ? <RefreshButton onClick={() => refresh()} /> : null}
      />
      <div ref={topRef} />
      {supportTouch ? (
        <PullToRefresh
          refreshingContent={<PullToRefreshIndicator />}
          onRefresh={async () => {
            refresh()
            await new Promise((resolve) => setTimeout(resolve, 1000))
          }}
          pullingContent=""
        >
          {list}
        </PullToRefresh>
      ) : (
        list
      )}
    </div>
  )
})
NotificationList.displayName = 'NotificationList'
export default NotificationList
