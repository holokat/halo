import BackgroundAudio from '@/components/BackgroundAudio'
import { useScrolledAway } from '@/hooks/useScrolledAway'
import { usePrimaryPage, useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { useNotification } from '@/providers/NotificationContext'
import { useTranslation } from 'react-i18next'
import AccountMenu from './AccountMenu'

export default function PhoneBar({ onWrite }: { onWrite: () => void }) {
  const { t } = useTranslation()
  const { navigate, current, display } = usePrimaryPage()
  const { currentIndex } = useSecondaryPage()
  const { checkLogin } = useNostr()
  const { hasNewNotification, newNotificationCount } = useNotification()
  const away = useScrolledAway(`${current}-${display}-${currentIndex}`)
  const at = (name: string) => (current === name && display ? 'page' : undefined)

  return (
    <>
      <BackgroundAudio className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+4.25rem)] z-40 overflow-hidden rounded-xl bg-popover" />
      <nav className="q-bar" data-away={away} aria-label={t('Main', { defaultValue: 'Main' })}>
        <button
          type="button"
          className="q-w"
          aria-current={at('home')}
          onClick={() => navigate('home')}
        >
          {t('Home')}
        </button>
        <button
          type="button"
          className="q-w"
          aria-current={at('explore')}
          onClick={() => navigate('explore')}
        >
          {t('Search')}
        </button>
        <button type="button" className="q-w" onClick={onWrite}>
          {t('Write', { defaultValue: 'Write' })}
        </button>
        <button
          type="button"
          className="q-w"
          aria-current={at('notifications')}
          onClick={() => checkLogin(() => navigate('notifications'))}
        >
          {t('Notifications')}
          {hasNewNotification && <b> {newNotificationCount}</b>}
        </button>
        <AccountMenu />
      </nav>
    </>
  )
}
