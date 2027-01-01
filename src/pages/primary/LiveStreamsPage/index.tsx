import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import PrimaryPageLayout from '@/layouts/PrimaryPageLayout'
import { RefreshButton } from '@/components/RefreshButton'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { TPageRef } from '@/types'
import { isTouchDevice } from '@/lib/utils'
import { useMemo } from 'react'
import LiveEventList, { TLiveEventListRef } from '@/components/LiveEventList'
import LiveStreamView from '@/components/LiveStreamView'
import { Event as NostrEvent } from 'nostr-tools'

type LiveStreamsPageProps = {
  streamToOpen?: {
    naddr: string
    title?: string
    event?: NostrEvent
    openedAt?: number
  } | null
}

const LiveStreamsPage = forwardRef<TPageRef, LiveStreamsPageProps>(({ streamToOpen }, ref) => {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const layoutRef = useRef<TPageRef>(null)
  const liveEventListRef = useRef<TLiveEventListRef>(null)
  const supportTouch = useMemo(() => isTouchDevice(), [])
  const [activeStream, setActiveStream] = useState<{
    naddr: string
    title: string
    event?: NostrEvent
  } | null>(null)

  useImperativeHandle(ref, () => layoutRef.current as TPageRef)

  const handleOpenStream = (naddr: string, event: NostrEvent) => {
    const title = event.tags.find((tag) => tag[0] === 'title')?.[1] || t('Live Stream')
    setActiveStream({ naddr, title, event })
  }

  const handleCloseStream = () => {
    setActiveStream(null)
  }

  useEffect(() => {
    if (!streamToOpen?.naddr) return

    setActiveStream({
      naddr: streamToOpen.naddr,
      title:
        streamToOpen.title ||
        streamToOpen.event?.tags.find((tag) => tag[0] === 'title')?.[1] ||
        t('Live Stream'),
      event: streamToOpen.event
    })
  }, [streamToOpen?.naddr, streamToOpen?.openedAt, streamToOpen?.title, streamToOpen?.event, t])

  return (
    <PrimaryPageLayout
      pageName="livestreams"
      ref={layoutRef}
      left={
        activeStream ? (
          <button type="button" className="q-w" onClick={handleCloseStream}>
            {t('Back', { defaultValue: 'Back' })}
          </button>
        ) : null
      }
      title={activeStream ? undefined : t('Live', { defaultValue: 'Live' })}
      controls={
        activeStream
          ? isSmallScreen && (
              <button type="button" className="q-w" onClick={handleCloseStream}>
                {t('Back', { defaultValue: 'Back' })}
              </button>
            )
          : !supportTouch && <RefreshButton onClick={() => liveEventListRef.current?.refresh()} />
      }
    >
      {activeStream ? (
        <LiveStreamView naddr={activeStream.naddr} initialEvent={activeStream.event} />
      ) : (
        <LiveEventList ref={liveEventListRef} onOpenStream={handleOpenStream} />
      )}
    </PrimaryPageLayout>
  )
})

LiveStreamsPage.displayName = 'LiveStreamsPage'
export default LiveStreamsPage
