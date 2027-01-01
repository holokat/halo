import { openCinema, rememberReel, type TReel } from '@/components/Cinema/store'
import { extractMediaUrls, hasMedia } from '@/lib/event'
import { Event } from 'nostr-tools'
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
import { filterSpamMarkedEvents } from '@/lib/spam-filter'
import { TFeedSubRequest } from '@/types'
import client from '@/services/client.service'
import { useSpamFilter } from '@/providers/SpamFilterProvider'

interface MediaItem {
  url: string
  type: 'image' | 'video'
  event: Event
}

function reelOf(event: Event): TReel {
  const { images, videos } = extractMediaUrls(event)
  return {
    event,
    photos: [
      ...images.map((url) => ({ url, pubkey: event.pubkey })),
      ...videos.map((url) => ({ url, pubkey: event.pubkey, video: true }))
    ]
  }
}

export type TMediaGridRef = {
  scrollToTop: (behavior?: ScrollBehavior) => void
  addEvents: (events: Event[]) => void
  clearEvents: () => void
  refresh: () => void
}

const MediaGrid = forwardRef(({ subRequests }: { subRequests?: TFeedSubRequest[] }, ref) => {
  const { t } = useTranslation()
  const { markedPubkeys } = useSpamFilter()
  const [events, setEvents] = useState<Event[]>([])
  const topRef = useRef<HTMLDivElement | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const mediaItems = useMemo(() => {
    const items: MediaItem[] = []
    const urlSet = new Set<string>()

    // Sort events by created_at descending
    const sortedEvents = filterSpamMarkedEvents(events, markedPubkeys).sort(
      (a, b) => b.created_at - a.created_at
    )

    sortedEvents.forEach((evt) => {
      const { images, videos } = extractMediaUrls(evt)

      images.forEach((url) => {
        if (!urlSet.has(url)) {
          urlSet.add(url)
          items.push({
            url,
            type: 'image',
            event: evt
          })
        }
      })

      videos.forEach((url) => {
        if (!urlSet.has(url)) {
          urlSet.add(url)
          items.push({
            url,
            type: 'video',
            event: evt
          })
        }
      })
    })

    return items
  }, [events, markedPubkeys])

  const scrollToTop = useCallback((behavior: ScrollBehavior = 'instant') => {
    setTimeout(() => {
      topRef.current?.scrollIntoView({ behavior, block: 'start' })
    }, 20)
  }, [])

  const addEvents = useCallback((newEvents: Event[]) => {
    setEvents((prev) => {
      const eventMap = new Map(prev.map((e) => [e.id, e]))
      newEvents.forEach((e) => eventMap.set(e.id, e))
      return Array.from(eventMap.values())
    })
  }, [])

  const clearEvents = useCallback(() => {
    setEvents([])
  }, [])

  const refresh = useCallback(() => {
    setEvents([])
    setIsLoading(false)
  }, [])

  useImperativeHandle(
    ref,
    () => ({
      scrollToTop,
      addEvents,
      clearEvents,
      refresh
    }),
    [scrollToTop, addEvents, clearEvents, refresh]
  )

  // Fetch events when subRequests are provided
  useEffect(() => {
    if (!subRequests || subRequests.length === 0) return

    setIsLoading(true)
    const eventMap = new Map<string, Event>()

    const unsubFns = subRequests.map(({ urls, filter }) => {
      return client.subscribe(urls, filter, {
        onevent: (event) => {
          // Only add events that have media
          if (hasMedia(event)) {
            eventMap.set(event.id, event)
            setEvents(Array.from(eventMap.values()))
          }
        },
        oneose: (eosed) => {
          if (eosed) {
            setIsLoading(false)
          }
        }
      })
    })

    return () => {
      unsubFns.forEach((unsub) => unsub.close())
    }
  }, [subRequests])

  // Cinema goes note by note, so each photo opens among the others from its own note.
  const open = (item: MediaItem, element: HTMLElement) => {
    const reel = reelOf(item.event)
    const index = reel.photos.findIndex((photo) => photo.url === item.url)
    openCinema(reel, Math.max(0, index), element)
  }

  if (mediaItems.length === 0) {
    return (
      <div className="q-end" role="status">
        {isLoading
          ? t('Looking for photos', { defaultValue: 'Looking for photos' })
          : t('No photos or videos yet', { defaultValue: 'No photos or videos yet' })}
      </div>
    )
  }

  return (
    <>
      <div ref={topRef} />
      <div className="q-photos">
        {mediaItems.map((item, index) => (
          <button
            key={`${item.event.id}-${item.url}-${index}`}
            type="button"
            data-reel=""
            ref={(element) => {
              if (!element) return
              rememberReel(element, reelOf(item.event))
            }}
            aria-label={
              item.type === 'video'
                ? t('Play video', { defaultValue: 'Play video' })
                : t('Open photo', { defaultValue: 'Open photo' })
            }
            onClick={(e) => open(item, e.currentTarget)}
          >
            {item.type === 'image' ? (
              <img src={item.url} alt="" loading="lazy" />
            ) : (
              <>
                <video src={item.url} preload="metadata" muted playsInline />
                <span>{t('Video', { defaultValue: 'Video' })}</span>
              </>
            )}
          </button>
        ))}
      </div>
    </>
  )
})

MediaGrid.displayName = 'MediaGrid'

export default MediaGrid
