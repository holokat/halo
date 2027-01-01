import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import PrimaryPageLayout from '@/layouts/PrimaryPageLayout'
import ArticleList, { TArticleListRef } from '@/components/ArticleList'
import { RefreshButton } from '@/components/RefreshButton'
import { useNostr } from '@/providers/NostrProvider'

import { TPageRef } from '@/types'
import { isTouchDevice } from '@/lib/utils'
import { useMemo } from 'react'
import client from '@/services/client.service'
import { BIG_RELAY_URLS } from '@/constants'
import { TFeedSubRequest } from '@/types'
import { useState } from 'react'
import { useFetchFollowings } from '@/hooks'

const ReadsPage = forwardRef((_, ref) => {
  const { t } = useTranslation()
  const layoutRef = useRef<TPageRef>(null)
  const articleListRef = useRef<TArticleListRef>(null)
  const { pubkey } = useNostr()
  const { followings } = useFetchFollowings(pubkey)
  const [subRequests, setSubRequests] = useState<TFeedSubRequest[]>([])
  const supportTouch = useMemo(() => isTouchDevice(), [])

  useImperativeHandle(ref, () => layoutRef.current)

  useEffect(() => {
    const init = async () => {
      // If logged in and has followings, show articles from people you follow
      if (pubkey && followings.length > 0) {
        setSubRequests(await client.buildAuthorOutboxSubRequests(followings))
      } else {
        // If not logged in or no followings, show public articles from big relays
        setSubRequests([
          {
            urls: BIG_RELAY_URLS,
            filter: {}
          }
        ])
      }
    }

    init()
  }, [pubkey, followings])

  let content: React.ReactNode = null

  if (subRequests.length === 0) {
    content = <div className="q-end">{t('Loading articles...')}</div>
  } else {
    content = <ArticleList ref={articleListRef} subRequests={subRequests} />
  }

  return (
    <PrimaryPageLayout
      pageName="reads"
      ref={layoutRef}
      title={t('Reads')}
      controls={
        !supportTouch && <RefreshButton onClick={() => articleListRef.current?.refresh()} />
      }
    >
      {content}
    </PrimaryPageLayout>
  )
})

ReadsPage.displayName = 'ReadsPage'
export default ReadsPage
