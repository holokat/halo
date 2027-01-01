import Explore from '@/components/Explore'
import { TSearchBarRef } from '@/components/SearchBar'
import PrimaryPageLayout, { TPrimaryPageLayoutRef } from '@/layouts/PrimaryPageLayout'
import { usePrimaryPage } from '@/PageManager'
import { TPrimaryPageName } from '@/page-manager/types'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { TSearchParams } from '@/types'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const ExplorePage = forwardRef(({ pageName = 'explore' }: { pageName?: TPrimaryPageName }, ref) => {
  const { t } = useTranslation()
  const { current, display } = usePrimaryPage()
  const { isSmallScreen } = useScreenSize()
  const [input, setInput] = useState('')
  const [searchParams, setSearchParams] = useState<TSearchParams | null>(null)
  const layoutRef = useRef<TPrimaryPageLayoutRef>(null)
  const searchBarRef = useRef<TSearchBarRef>(null)
  const isActive = current === pageName && display

  useImperativeHandle(ref, () => ({
    scrollToTop: (behavior: ScrollBehavior = 'smooth') => layoutRef.current?.scrollToTop(behavior)
  }))

  // Arriving here on a desktop, you can just start typing.
  useEffect(() => {
    if (isActive && !isSmallScreen && !searchParams) {
      const timer = setTimeout(() => searchBarRef.current?.focus(), 0)
      return () => clearTimeout(timer)
    }
  }, [isActive])

  return (
    <PrimaryPageLayout ref={layoutRef} pageName={pageName}>
      <h1 className="sr-only">{t('Search')}</h1>
      <Explore
        ref={searchBarRef}
        input={input}
        setInput={setInput}
        searchParams={searchParams}
        onSearch={(params) => {
          setSearchParams(params)
          if (params?.input) {
            setInput(params.input)
          }
          layoutRef.current?.scrollToTop('instant')
        }}
      />
    </PrimaryPageLayout>
  )
})
ExplorePage.displayName = 'ExplorePage'
export default ExplorePage
