import BackArrow from '@/components/BackArrow'
import PageTitle from '@/components/PageTitle'
import DayLine from '@/components/Shell/DayLine'
import { useScrolledAway } from '@/hooks/useScrolledAway'
import { cn } from '@/lib/utils'
import { useSecondaryPage } from '@/PageManager'
import { DeepBrowsingProvider } from '@/providers/DeepBrowsingProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { useTranslation } from 'react-i18next'

const SecondaryPageLayout = forwardRef(
  (
    {
      children,
      index,
      title,
      controls,
      left,
      right,
      hideBackButton = false,
      onClose
    }: {
      children?: React.ReactNode
      index?: number
      title?: React.ReactNode
      controls?: React.ReactNode
      left?: React.ReactNode
      right?: React.ReactNode
      hideBackButton?: boolean
      onClose?: () => void
    },
    ref
  ) => {
    const { t } = useTranslation()
    const scrollAreaRef = useRef<HTMLDivElement>(null)
    const { isSmallScreen } = useScreenSize()
    const { currentIndex, pop } = useSecondaryPage()
    const away = useScrolledAway()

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

    useEffect(() => {
      if (isSmallScreen) {
        setTimeout(() => window.scrollTo({ top: 0 }), 10)
      }
    }, [])

    const back = !hideBackButton && <BackArrow onClick={() => (onClose ? onClose() : pop())} />

    const head = (title || controls) && (
      <div className="q-pagehead">
        {title && (typeof title === 'string' ? <PageTitle>{title}</PageTitle> : title)}
        {controls && <div className={cn('q-row', !title && 'mt-0')}>{controls}</div>}
      </div>
    )

    if (isSmallScreen) {
      return (
        <DeepBrowsingProvider active={currentIndex === index}>
          <div className="q-page">
            <div className="q-top" data-away={away}>
              <div className="q-top-line">{back}</div>
            </div>
            {head}
            <main>{children}</main>
          </div>
        </DeepBrowsingProvider>
      )
    }

    return (
      <DeepBrowsingProvider active={currentIndex === index} scrollAreaRef={scrollAreaRef}>
        <div className="q-scroll" data-radix-scroll-area-viewport="" ref={scrollAreaRef}>
          <div className="q-page">
            <aside className="q-left">
              <div className="q-side">
                {back}
                {left ?? <DayLine />}
                <div data-new-notes-place />
              </div>
            </aside>
            {head}
            <main>{children}</main>
            {right && <aside className="q-right">{right}</aside>}
          </div>
        </div>
      </DeepBrowsingProvider>
    )
  }
)
SecondaryPageLayout.displayName = 'SecondaryPageLayout'
export default SecondaryPageLayout
