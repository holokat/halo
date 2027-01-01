import { usePrimaryPage } from '@/PageManager'
import { useFeed } from '@/providers/FeedProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useTranslation } from 'react-i18next'

/** The three feeds, as words. Saved and Following ask you to log in when you need to. */
export function useFeedNav() {
  const { t } = useTranslation()
  const { navigate, current, display } = usePrimaryPage()
  const { pubkey, checkLogin } = useNostr()
  const { feedInfo, switchFeed } = useFeed()
  const atHome = current === 'home' && display

  return (['following', 'trending', 'bookmarks'] as const).map((feedType) => ({
    id: feedType,
    label:
      feedType === 'following'
        ? t('Following')
        : feedType === 'trending'
          ? t('Trending')
          : t('Saved', { defaultValue: 'Saved' }),
    active: atHome && feedInfo.feedType === feedType,
    go: () => {
      const open = () => {
        if (feedInfo.feedType !== feedType) {
          void switchFeed(feedType, { pubkey: pubkey ?? undefined })
        }
        navigate('home')
      }
      if (feedType === 'trending' || pubkey) open()
      else void checkLogin()
    }
  }))
}
