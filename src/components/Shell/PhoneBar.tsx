import BackgroundAudio from '@/components/BackgroundAudio'
import { useScrolledAway } from '@/hooks/useScrolledAway'
import { usePrimaryPage, useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { useNotification } from '@/providers/NotificationContext'
import { useTranslation } from 'react-i18next'
import AccountMenu from './AccountMenu'
import HereRing from './HereRing'
import NavIcon from './NavIcon'
import ScheduledNav from './ScheduledNav'

export default function PhoneBar({ onWrite }: { onWrite: () => void }) {
  const { t } = useTranslation()
  const { navigate, current, display } = usePrimaryPage()
  const { currentIndex } = useSecondaryPage()
  const { checkLogin } = useNostr()
  const { hasNewNotification, newNotificationCount } = useNotification()
  const away = useScrolledAway(`${current}-${display}-${currentIndex}`)
  const at = (name: string) => current === name && display

  return (
    <>
      <BackgroundAudio className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+4.25rem)] z-40 overflow-hidden rounded-xl bg-popover" />
      <nav className="q-bar" data-away={away} aria-label={t('Main', { defaultValue: 'Main' })}>
        <NavIcon
          icon="home"
          label={t('Home')}
          active={at('home')}
          onClick={() => navigate('home')}
        />
        <NavIcon
          icon="search"
          label={t('Search')}
          active={at('explore')}
          onClick={() => navigate('explore')}
        />
        <ScheduledNav />
        <NavIcon icon="write" label={t('Write', { defaultValue: 'Write' })} onClick={onWrite} />
        <NavIcon
          icon="notifications"
          label={t('Notifications')}
          active={at('notifications')}
          count={hasNewNotification ? newNotificationCount : undefined}
          onClick={() => checkLogin(() => navigate('notifications'))}
        />
        <AccountMenu />
        <HereRing />
      </nav>
    </>
  )
}
