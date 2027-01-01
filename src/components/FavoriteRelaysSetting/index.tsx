import { SettingsSection } from '@/components/Settings'
import FollowsRelayRecommendations from '@/components/MailboxSetting/FollowsRelayRecommendations'
import { useFavoriteRelays } from '@/providers/FavoriteRelaysProvider'
import { useTranslation } from 'react-i18next'
import AddNewRelay from './AddNewRelay'
import AddNewRelaySet from './AddNewRelaySet'
import FavoriteRelayList from './FavoriteRelayList'
import { RelaySetsSettingComponentProvider } from './provider'
import RelaySetList from './RelaySetList'
import RecommendedRelays from './RecommendedRelays'

type Props = {
  compact?: boolean
  hideRelaySets?: boolean
  hideRelayList?: boolean
  hideManualAdd?: boolean
  hideAutoSaveNotice?: boolean
  includeFollowsRecommendations?: boolean
}

export default function FavoriteRelaysSetting({
  compact = false,
  hideRelaySets = false,
  hideRelayList = false,
  hideManualAdd = false,
  hideAutoSaveNotice = false,
  includeFollowsRecommendations = false
}: Props) {
  const { t } = useTranslation()
  const { favoriteRelays, addFavoriteRelays } = useFavoriteRelays()

  return (
    <RelaySetsSettingComponentProvider>
      {!hideAutoSaveNotice && (
        <p className="mt-6 text-muted-foreground">
          {t('Changes in this section save automatically.')}
        </p>
      )}

      {!hideRelayList && (
        <SettingsSection title={t('Saved sources')}>
          <FavoriteRelayList hideTitle />
          {!hideManualAdd && <AddNewRelay />}
        </SettingsSection>
      )}

      {!hideRelaySets && (
        <SettingsSection title={t('Source groups')}>
          <p className="mb-2 text-muted-foreground">
            {t('Create reusable relay groups for different views.')}
          </p>
          <RelaySetList hideTitle />
          {!hideManualAdd && <AddNewRelaySet />}
        </SettingsSection>
      )}

      <SettingsSection title={t('Suggestions')}>
        <RecommendedRelays />
        {includeFollowsRecommendations && (
          <FollowsRelayRecommendations
            existingRelayUrls={favoriteRelays}
            title={compact ? t('From follows') : t('From people you follow')}
            onAddRelay={(url) => {
              addFavoriteRelays([url])
            }}
          />
        )}
      </SettingsSection>
    </RelaySetsSettingComponentProvider>
  )
}
