import { useScrolledAway } from '@/hooks/useScrolledAway'
import { usePrimaryPage, useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { useNotification } from '@/providers/NotificationContext'
import { useTranslation } from 'react-i18next'
import AccountMenu from './AccountMenu'
import { useFeedNav } from './useFeedNav'

export default function Header({ onWrite }: { onWrite: () => void }) {
  const { t } = useTranslation()
  const { navigate, current, display } = usePrimaryPage()
  const { currentIndex } = useSecondaryPage()
  const { checkLogin } = useNostr()
  const { hasNewNotification, newNotificationCount } = useNotification()
  const feeds = useFeedNav()
  const away = useScrolledAway(`${current}-${display}-${currentIndex}`)

  const page = (name: 'lists' | 'explore' | 'notifications') =>
    current === name && display ? 'page' : undefined

  return (
    <header className="q-head" data-away={away}>
      <button type="button" className="q-home" onClick={() => navigate('home')}>
        halo
      </button>
      <nav className="q-nav" aria-label={t('Main', { defaultValue: 'Main' })}>
        {feeds.map((feed) => (
          <button
            key={feed.id}
            type="button"
            className="q-w"
            aria-current={feed.active ? 'page' : undefined}
            onClick={feed.go}
          >
            {feed.label}
          </button>
        ))}
        <button
          type="button"
          className="q-w"
          aria-current={page('lists')}
          onClick={() => navigate('lists')}
        >
          {t('Lists')}
        </button>
      </nav>
      <div className="q-tools">
        <button
          type="button"
          className="q-w"
          aria-current={page('explore')}
          onClick={() => navigate('explore')}
        >
          {t('Search')}
        </button>
        <button
          type="button"
          className="q-w"
          aria-current={page('notifications')}
          onClick={() => checkLogin(() => navigate('notifications'))}
        >
          {t('Notifications')}
          {hasNewNotification && <b> {newNotificationCount}</b>}
        </button>
        <button type="button" className="q-w" onClick={onWrite}>
          {t('Write', { defaultValue: 'Write' })}
        </button>
        <AccountMenu />
      </div>
    </header>
  )
}
