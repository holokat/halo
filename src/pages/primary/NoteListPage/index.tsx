import BookmarkList from '@/components/BookmarkList'
import NormalFeed from '@/components/NormalFeed'
import RelayInfo from '@/components/RelayInfo'
import TrendingNotes from '@/components/TrendingNotes'
import {
  getCustomFeedSubRequests,
  shouldBypassHashtagLimitForCustomFeed,
  shouldBypassTrustFilterForCustomFeed
} from '@/lib/custom-feed'
import PrimaryPageLayout from '@/layouts/PrimaryPageLayout'
import { useCurrentRelays } from '@/providers/CurrentRelaysProvider'
import { useCustomFeeds } from '@/providers/CustomFeedsProvider'
import { useFeed } from '@/providers/FeedProvider'
import { useNostr } from '@/providers/NostrProvider'
import { TPageRef } from '@/types'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import FeedTitle from './FeedTitle'
import FollowingFeed from './FollowingFeed'
import NewsFeed from './NewsFeed'
import PollsFeed from './PollsFeed'
import RelaysFeed from './RelaysFeed'
import OneNotePerPersonFeed from './OneNotePerPersonFeed'

const NoteListPage = forwardRef((_, ref) => {
  const { t } = useTranslation()
  const { addRelayUrls, removeRelayUrls } = useCurrentRelays()
  const layoutRef = useRef<TPageRef>(null)
  const { pubkey, checkLogin } = useNostr()
  const { feedInfo, relayUrls, isReady } = useFeed()
  const { customFeeds } = useCustomFeeds()
  const [showRelayDetails, setShowRelayDetails] = useState(false)
  useImperativeHandle(ref, () => layoutRef.current)

  useEffect(() => {
    if (layoutRef.current) {
      layoutRef.current.scrollToTop('instant')
    }
  }, [JSON.stringify(relayUrls), feedInfo])

  useEffect(() => {
    if (relayUrls.length) {
      addRelayUrls(relayUrls)
      return () => {
        removeRelayUrls(relayUrls)
      }
    }
  }, [relayUrls])

  let content: React.ReactNode = null
  if (!isReady) {
    content = <div className="q-end">{t('Loading')}</div>
  } else if (feedInfo.feedType === 'following' && !pubkey) {
    content = (
      <div className="q-end">
        <button type="button" className="q-word" onClick={() => checkLogin()}>
          {t('Please login to view following feed')}
        </button>
      </div>
    )
  } else if (feedInfo.feedType === 'bookmarks') {
    if (!pubkey) {
      content = (
        <div className="q-end">
          <button type="button" className="q-word" onClick={() => checkLogin()}>
            {t('Please login to view bookmarks')}
          </button>
        </div>
      )
    } else {
      content = <BookmarkList />
    }
  } else if (feedInfo.feedType === 'polls') {
    if (!pubkey) {
      content = (
        <div className="q-end">
          <button type="button" className="q-word" onClick={() => checkLogin()}>
            {t('Please login to view polls', { defaultValue: 'Please login to view polls' })}
          </button>
        </div>
      )
    } else {
      content = <PollsFeed />
    }
  } else if (feedInfo.feedType === 'custom') {
    const customFeed = customFeeds.find((f) => f.id === feedInfo.id)
    if (!customFeed) {
      content = <div className="q-end">{t('Custom feed not found')}</div>
    } else {
      // Render the feed based on search params
      const subRequests = getCustomFeedSubRequests(customFeed)
      if (subRequests.length > 0) {
        content = (
          <NormalFeed
            subRequests={subRequests}
            showRelayCloseReason
            initialEoseThreshold={1}
            hideUntrustedNotes={
              shouldBypassTrustFilterForCustomFeed(customFeed.id) ? false : undefined
            }
            ignoreHashtagLimit={shouldBypassHashtagLimitForCustomFeed(customFeed.id)}
          />
        )
      } else {
        content = <div className="q-end">{t('Custom feed has no filters configured')}</div>
      }
    }
  } else if (feedInfo.feedType === 'following') {
    content = <FollowingFeed />
  } else if (feedInfo.feedType === 'trending') {
    content = <TrendingNotes showHeader={false} />
  } else if (feedInfo.feedType === 'news') {
    content = <NewsFeed />
  } else if (feedInfo.feedType === 'one-per-person') {
    if (!pubkey) {
      content = (
        <div className="q-end">
          <button type="button" className="q-word" onClick={() => checkLogin()}>
            {t('Please login to view latest note feed')}
          </button>
        </div>
      )
    } else {
      content = <OneNotePerPersonFeed />
    }
  } else {
    content = (
      <>
        {showRelayDetails && feedInfo.feedType === 'relay' && !!feedInfo.id && (
          <RelayInfo url={feedInfo.id!} className="mb-2 pt-3" />
        )}
        <RelaysFeed />
      </>
    )
  }

  const isEverydayFeed = ['following', 'trending', 'bookmarks'].includes(feedInfo.feedType)

  return (
    <PrimaryPageLayout
      pageName="home"
      ref={layoutRef}
      showFeeds
      title={isEverydayFeed ? undefined : <FeedTitle />}
      controls={
        feedInfo.feedType === 'relay' && !!feedInfo.id ? (
          <button
            type="button"
            className="q-w"
            aria-expanded={showRelayDetails}
            data-on={showRelayDetails}
            onClick={() => setShowRelayDetails((show) => !show)}
          >
            {t('About this relay', { defaultValue: 'About this relay' })}
          </button>
        ) : undefined
      }
    >
      {isEverydayFeed && (
        <h1 className="sr-only">
          <FeedTitle />
        </h1>
      )}
      {content}
    </PrimaryPageLayout>
  )
})
NoteListPage.displayName = 'NoteListPage'
export default NoteListPage
