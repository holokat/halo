import { INTERESTS_FEED_ID } from '@/lib/custom-feed'
import { simplifyUrl } from '@/lib/url'
import { useCustomFeeds } from '@/providers/CustomFeedsProvider'
import { useFavoriteRelays } from '@/providers/FavoriteRelaysProvider'
import { useFeed } from '@/providers/FeedProvider'
import { useTranslation } from 'react-i18next'

export default function FeedTitle() {
  const { t } = useTranslation()
  const { feedInfo } = useFeed()
  const { relaySets } = useFavoriteRelays()
  const { customFeeds } = useCustomFeeds()

  switch (feedInfo.feedType) {
    case 'following':
      return <>{t('Following')}</>
    case 'trending':
      return <>{t('Trending')}</>
    case 'bookmarks':
      return <>{t('Saved', { defaultValue: 'Saved' })}</>
    case 'news':
      return <>{t('News', { defaultValue: 'News' })}</>
    case 'polls':
      return <>{t('Polls')}</>
    case 'one-per-person':
      return <>{t('Latest Note')}</>
    case 'custom':
      if (feedInfo.id === INTERESTS_FEED_ID) {
        return <>{t('Interests', { defaultValue: 'Interests' })}</>
      }
      return <>{customFeeds.find((feed) => feed.id === feedInfo.id)?.name ?? t('Custom Feed')}</>
    case 'relay':
      return <>{simplifyUrl(feedInfo.id ?? '')}</>
    default: {
      const set = relaySets.find((relaySet) => relaySet.id === feedInfo.id)
      return <>{set?.name ?? set?.id ?? t('Relays')}</>
    }
  }
}
