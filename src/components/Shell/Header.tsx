import { HaloWordmark } from '@/components/HaloMark'
import { useScrolledAway } from '@/hooks/useScrolledAway'
import { usePrimaryPage, useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { useNotification } from '@/providers/NotificationContext'
import { useTranslation } from 'react-i18next'
import AccountMenu from './AccountMenu'
import NavIcon from './NavIcon'
import { useFeedNav } from './useFeedNav'

export default function Header({ onWrite }: { onWrite: () => void }) {
  const { t } = useTranslation()
  const { navigate, current, display } = usePrimaryPage()
  const { currentIndex } = useSecondaryPage()
  const { checkLogin } = useNostr()
  const { hasNewNotification, newNotificationCount } = useNotification()
  const feeds = useFeedNav()
  const away = useScrolledAway(`${current}-${display}-${currentIndex}`)

  const at = (name: 'lists' | 'explore' | 'notifications') => current === name && display

  return (
    <header className="q-head" data-away={away}>
      <button type="button" className="q-home" aria-label="Halo" onClick={() => navigate('home')}>
        <HaloWordmark />
      </button>
      <nav className="q-nav" aria-label={t('Main', { defaultValue: 'Main' })}>
        {feeds.map((feed) => (
          <NavIcon
            key={feed.id}
            icon={feed.id}
            label={feed.label}
            active={feed.active}
            onClick={feed.go}
          />
        ))}
        <NavIcon
          icon="lists"
          label={t('Lists')}
          active={at('lists')}
          onClick={() => navigate('lists')}
        />
      </nav>
      <div className="q-tools">
        <NavIcon
          icon="search"
          label={t('Search')}
          active={at('explore')}
          onClick={() => navigate('explore')}
        />
        <NavIcon
          icon="notifications"
          label={t('Notifications')}
          active={at('notifications')}
          count={hasNewNotification ? newNotificationCount : undefined}
          onClick={() => checkLogin(() => navigate('notifications'))}
        />
        <NavIcon icon="write" label={t('Write', { defaultValue: 'Write' })} onClick={onWrite} />
        <AccountMenu />
      </div>
    </header>
  )
}
