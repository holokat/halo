import MailboxSetting, { TMailboxSettingSaveState } from '@/components/MailboxSetting'
import FavoriteRelaysSetting from '@/components/FavoriteRelaysSetting'
import { Button } from '@/components/ui/button'
import { SettingRow, SettingsLayout, SettingsSection } from '@/components/Settings'
import Tabs from '@/components/Tabs'
import { toRelay } from '@/lib/link'
import { simplifyUrl } from '@/lib/url'
import { SecondaryPageLink } from '@/PageManager'
import { useCurrentRelays } from '@/providers/CurrentRelaysProvider'
import { useFavoriteRelays } from '@/providers/FavoriteRelaysProvider'
import { useNostr } from '@/providers/NostrProvider'
import client from '@/services/client.service'
import { forwardRef, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

const DEFAULT_SAVE_STATE: TMailboxSettingSaveState = {
  save: () => undefined,
  canSave: false,
  isSaving: false
}

type TRelaySettingsTab = 'mailbox' | 'favorite-relays'

const RelaySettingsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()
  const { pubkey, relayList, inboxRelayUrls, checkLogin } = useNostr()
  const activeRelayUrls = useCurrentRelays().relayUrls
  const { favoriteRelays } = useFavoriteRelays()
  const [saveState, setSaveState] = useState<TMailboxSettingSaveState>(DEFAULT_SAVE_STATE)
  const [activeTab, setActiveTab] = useState<TRelaySettingsTab>('mailbox')
  const [showCustomize, setShowCustomize] = useState(false)
  const [showDiagnostics, setShowDiagnostics] = useState(false)
  const [trackedRelays, setTrackedRelays] = useState(() => client.getTrackedRelayStates())

  useEffect(() => {
    const sync = () => {
      setTrackedRelays(client.getTrackedRelayStates())
    }

    sync()
    const intervalId = window.setInterval(sync, 2000)
    return () => {
      window.clearInterval(intervalId)
    }
  }, [])

  const replaceHash = (hash?: 'mailbox' | 'favorite-relays' | 'advanced') => {
    const suffix = hash ? `#${hash}` : ''
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}${suffix}`
    )
  }

  useEffect(() => {
    const syncFromHash = () => {
      if (window.location.hash === '#favorite-relays') {
        setActiveTab('favorite-relays')
        setShowCustomize(true)
        setShowDiagnostics(false)
        return
      }

      if (window.location.hash === '#mailbox') {
        setActiveTab('mailbox')
        setShowCustomize(true)
        setShowDiagnostics(false)
        return
      }

      if (window.location.hash === '#advanced') {
        setShowDiagnostics(true)
        setShowCustomize(false)
        return
      }

      setShowCustomize(false)
      setShowDiagnostics(false)
    }

    syncFromHash()
    window.addEventListener('hashchange', syncFromHash)
    return () => {
      window.removeEventListener('hashchange', syncFromHash)
    }
  }, [])

  const openPart = (part: 'overview' | TRelaySettingsTab | 'advanced') => {
    setShowDiagnostics(part === 'advanced')
    setShowCustomize(part === 'mailbox' || part === 'favorite-relays')
    if (part === 'mailbox' || part === 'favorite-relays') setActiveTab(part)
    replaceHash(part === 'overview' ? undefined : part)
  }
  const part = showDiagnostics ? 'advanced' : showCustomize ? activeTab : 'overview'
  const connectedCount = trackedRelays.filter((relay) => relay.connected).length

  return (
    <SettingsLayout ref={ref} index={index} page="network" title={t('Network')}>
      {!pubkey ? (
        <div className="q-end">
          {t('Sign in to manage your network settings')}.{' '}
          <button type="button" className="q-word" onClick={() => checkLogin()}>
            {t('Login')}
          </button>
        </div>
      ) : !relayList ? (
        <div className="q-end" role="status">
          {t('Loading network settings...')}
        </div>
      ) : (
        <>
          <Tabs
            value={part}
            tabs={[
              { value: 'overview', label: t('Overview', { defaultValue: 'Overview' }) },
              { value: 'mailbox', label: t('Your relays', { defaultValue: 'Your relays' }) },
              { value: 'favorite-relays', label: t('Sources') },
              { value: 'advanced', label: t('Connections', { defaultValue: 'Connections' }) }
            ]}
            onTabChange={(next) => openPart(next as typeof part)}
          />

          {part === 'overview' && (
            <SettingsSection>
              <p className="qr mb-5">
                {t(
                  'Halo automatically picks relay connections for feeds, posting, and discovery while you use the app.'
                )}
              </p>
              <SettingRow label={t('Connected')}>
                {t('{{count}} relays', { count: connectedCount })}
              </SettingRow>
              <SettingRow label={t('Feeds')}>
                {t('{{count}} relays', {
                  count: relayList.originalRelays.filter(({ scope }) => scope !== 'write').length
                })}
              </SettingRow>
              <SettingRow label={t('Posting')}>
                {t('{{count}} relays', {
                  count: relayList.originalRelays.filter(({ scope }) => scope !== 'read').length
                })}
              </SettingRow>
              <SettingRow label={t('Message delivery')}>
                {inboxRelayUrls.length > 0
                  ? t('{{count}} relays', { count: inboxRelayUrls.length })
                  : t('Optional setup')}
              </SettingRow>
              <SettingRow label={t('Saved sources')}>{favoriteRelays.length}</SettingRow>
            </SettingsSection>
          )}

          {part === 'mailbox' && (
            <>
              <MailboxSetting onSaveStateChange={setSaveState} />
              <div className="q-savebar">
                <Button disabled={!saveState.canSave} onClick={saveState.save}>
                  {saveState.isSaving ? t('Saving', { defaultValue: 'Saving' }) : t('Save')}
                </Button>
              </div>
            </>
          )}

          {part === 'favorite-relays' && (
            <FavoriteRelaysSetting compact includeFollowsRecommendations hideAutoSaveNotice />
          )}

          {part === 'advanced' && (
            <SettingsSection>
              <p className="mb-4 text-muted-foreground">
                {t(
                  'For troubleshooting and power users. These relay connections change as you move around the app.'
                )}
              </p>
              {trackedRelays.length === 0 && (
                <div className="q-end">
                  {t('Open a feed or relay view and active relay connections will show up here.')}
                </div>
              )}
              {trackedRelays.map((relay) => (
                <div key={relay.url} className="q-line">
                  <SecondaryPageLink to={toRelay(relay.url)} className="hover:underline">
                    {simplifyUrl(relay.url)}
                  </SecondaryPageLink>
                  <span className="shrink-0 text-muted-foreground">
                    {[
                      relay.connected
                        ? t('Connected')
                        : t('Not connected', { defaultValue: 'Not connected' }),
                      relay.subscriptionCount > 0 &&
                        t('{{count}} live', {
                          count: relay.subscriptionCount,
                          defaultValue: '{{count}} live'
                        }),
                      activeRelayUrls.includes(relay.url) && t('In view')
                    ]
                      .filter(Boolean)
                      .join(', ')}
                  </span>
                </div>
              ))}
            </SettingsSection>
          )}
        </>
      )}
    </SettingsLayout>
  )
})
RelaySettingsPage.displayName = 'RelaySettingsPage'
export default RelaySettingsPage
