import BackgroundAudio from '@/components/BackgroundAudio'
import Cinema from '@/components/Cinema'
import PostEditor from '@/components/PostEditor'
import Header from '@/components/Shell/Header'
import PhoneBar from '@/components/Shell/PhoneBar'
import Quoter from '@/components/Shell/Quoter'
import ReadingLight from '@/components/Shell/ReadingLight'
import { preloadRestOfApp } from '@/lib/idle-preload'
import { useNostr } from '@/providers/NostrProvider'
import postEditorCache from '@/services/post-editor-cache.service'
import {
  cloneElement,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode
} from 'react'
import { useFeed } from '@/providers/FeedProvider'
import { usePageMotion } from './page-motion'
import { type TPrimaryPageName, type TStackItem } from './types'

type TPrimaryPageEntry = {
  name: TPrimaryPageName
  element: ReactNode
  props?: any
}

export function PageManagerShell({
  isSmallScreen,
  primaryPages,
  currentPrimaryPage,
  secondaryStack
}: {
  isSmallScreen: boolean
  primaryPages: TPrimaryPageEntry[]
  currentPrimaryPage: TPrimaryPageName
  secondaryStack: TStackItem[]
}) {
  const { checkLogin, pubkey } = useNostr()
  const [writing, setWriting] = useState(false)
  // A page that reloaded while a note was being written opens it again, where it was left.
  const wasWriting = useRef(postEditorCache.hasUnfinishedNote())
  useEffect(() => {
    if (!pubkey || !wasWriting.current) return
    wasWriting.current = false
    setWriting(true)
  }, [pubkey])
  const write = useCallback(() => {
    void checkLogin(() => setWriting(true))
  }, [checkLogin])

  useEffect(preloadRestOfApp, [])

  const top = secondaryStack.length - 1
  const pagesRef = useRef<HTMLDivElement>(null)
  const { feedInfo } = useFeed()
  usePageMotion(
    pagesRef,
    {
      page: top < 0 ? currentPrimaryPage : `deep-${secondaryStack[top].index}`,
      place: currentPrimaryPage === 'home' ? feedInfo.feedType : currentPrimaryPage,
      depth: top + 1
    },
    // On a phone every page scrolls the same window, so two cannot be on the screen at once.
    !isSmallScreen
  )
  const pages = (
    <div className="q-pages" ref={pagesRef}>
      {secondaryStack.map((item, index) => (
        <div
          key={item.index}
          data-page={`deep-${item.index}`}
          style={{ display: index === top ? 'block' : 'none' }}
        >
          {item.component}
        </div>
      ))}
      {primaryPages.map(({ name, element, props }) => (
        <div
          key={name}
          data-page={name}
          style={{ display: top < 0 && currentPrimaryPage === name ? 'block' : 'none' }}
        >
          {props ? cloneElement(element as ReactElement, props) : element}
        </div>
      ))}
    </div>
  )

  return (
    <>
      {isSmallScreen ? (
        <>
          {pages}
          <PhoneBar onWrite={write} />
        </>
      ) : (
        <div className="q-shell">
          <Header onWrite={write} />
          {pages}
          <BackgroundAudio className="fixed bottom-6 right-[--edge] z-40 w-80 overflow-hidden rounded-xl bg-popover" />
        </div>
      )}
      <ReadingLight onWrite={write} />
      <Quoter />
      <Cinema />
      <PostEditor open={writing} setOpen={setWriting} />
    </>
  )
}
