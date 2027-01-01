import DayLine from '@/components/Shell/DayLine'
import { HaloWordmark } from '@/components/HaloMark'
import NavIcon from '@/components/Shell/NavIcon'
import { useFeedNav } from '@/components/Shell/useFeedNav'
import { useScrolledAway } from '@/hooks/useScrolledAway'
import { cn } from '@/lib/utils'
import { TPrimaryPageName, usePrimaryPage } from '@/PageManager'
import { DeepBrowsingProvider } from '@/providers/DeepBrowsingProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { useTranslation } from 'react-i18next'

const PrimaryPageLayout = forwardRef(
  (
    {
      children,
      title,
      controls,
      left = <DayLine />,
      pageName,
      showFeeds = false
    }: {
      children?: React.ReactNode
      title?: React.ReactNode
      controls?: React.ReactNode
      left?: React.ReactNode
      pageName: TPrimaryPageName
      showFeeds?: boolean
    },
    ref
  ) => {
    const { t } = useTranslation()
    const scrollAreaRef = useRef<HTMLDivElement>(null)
    const phonePageRef = useRef<HTMLDivElement>(null)
    const phoneScrollTopRef = useRef(0)
    const { isSmallScreen } = useScreenSize()
    const { current, display } = usePrimaryPage()

    useImperativeHandle(
      ref,
      () => ({
        scrollToTop: (behavior: ScrollBehavior = 'smooth') => {
          setTimeout(() => {
            ;(scrollAreaRef.current ?? window).scrollTo({ top: 0, behavior })
          }, 10)
        }
      }),
      []
    )

    // Phone pages share the window's scroll, so each one remembers its own place.
    useEffect(() => {
      if (!isSmallScreen) return

      const isVisible = () => !!phonePageRef.current?.getClientRects().length

      if (isVisible()) {
        window.scrollTo({ top: phoneScrollTopRef.current, behavior: 'instant' })
      }
      const handleScroll = () => {
        if (isVisible()) {
          phoneScrollTopRef.current = window.scrollY
        }
      }
      window.addEventListener('scroll', handleScroll)
      return () => window.removeEventListener('scroll', handleScroll)
    }, [current, isSmallScreen, display])

    const head = (title || controls) && (
      <div className="q-pagehead">
        {title && <h1 className="q-title">{title}</h1>}
        {controls && <div className={cn('q-row', !title && 'mt-0')}>{controls}</div>}
      </div>
    )

    if (isSmallScreen) {
      return (
        <DeepBrowsingProvider active={current === pageName && display}>
          <div className="q-page" ref={phonePageRef}>
            <PhoneTop showFeeds={showFeeds} />
            {head}
            <main>{children}</main>
          </div>
        </DeepBrowsingProvider>
      )
    }

    return (
      <DeepBrowsingProvider active={current === pageName && display} scrollAreaRef={scrollAreaRef}>
        <div className="q-scroll" data-radix-scroll-area-viewport="" ref={scrollAreaRef}>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-foreground focus:px-4 focus:py-2 focus:text-background"
          >
            {t('Skip to main content', { defaultValue: 'Skip to main content' })}
          </a>
          <div className="q-page">
            <aside className="q-left">
              <div>
                {left}
                <div data-new-notes-place />
              </div>
            </aside>
            {head}
            <main id="main-content">{children}</main>
          </div>
        </div>
      </DeepBrowsingProvider>
    )
  }
)
PrimaryPageLayout.displayName = 'PrimaryPageLayout'
export default PrimaryPageLayout

export type TPrimaryPageLayoutRef = {
  scrollToTop: (behavior?: ScrollBehavior) => void
}

function PhoneTop({ showFeeds }: { showFeeds: boolean }) {
  const { navigate } = usePrimaryPage()
  const feeds = useFeedNav()
  const away = useScrolledAway()

  return (
    <div className="q-top" data-away={away}>
      <div className="q-top-line">
        <button type="button" className="q-home" aria-label="Halo" onClick={() => navigate('home')}>
          <HaloWordmark />
        </button>
        {showFeeds && (
          <div className="q-feeds">
            {feeds.map((feed) => (
              <NavIcon
                key={feed.id}
                icon={feed.id}
                label={feed.label}
                active={feed.active}
                onClick={feed.go}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
