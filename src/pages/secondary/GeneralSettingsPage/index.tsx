import {
  SettingChoice,
  SettingRow,
  SettingsLayout,
  SettingsSection,
  SettingSwitch
} from '@/components/Settings'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { DISTRACTION_FREE_MODE, NOTIFICATION_LIST_STYLE } from '@/constants'
import { LocalizedLanguageNames, TLanguage } from '@/i18n'
import { useDisableAvatarAnimations } from '@/providers/DisableAvatarAnimationsProvider'
import { useDistractionFreeMode } from '@/providers/DistractionFreeModeProvider'
import { useLowBandwidthMode } from '@/providers/LowBandwidthModeProvider'
import { useReadsVisibility } from '@/providers/ReadsVisibilityProvider'
import { useRTL } from '@/providers/RTLProvider'
import { useTextOnlyMode } from '@/providers/TextOnlyModeProvider'
import { useUserPreferences } from '@/providers/UserPreferencesProvider'
import { TDistractionFreeMode, TNotificationStyle } from '@/types'
import { SelectValue } from '@radix-ui/react-select'
import { forwardRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const GeneralSettingsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t, i18n } = useTranslation()
  const [language, setLanguage] = useState<TLanguage>(i18n.language as TLanguage)
  const { distractionFreeMode, setDistractionFreeMode } = useDistractionFreeMode()
  const { hideReadsInProfiles, setHideReadsInProfiles } = useReadsVisibility()
  const { isRTL, toggleRTL, showRTLToggle } = useRTL()
  const { textOnlyMode, setTextOnlyMode } = useTextOnlyMode()
  const { lowBandwidthMode, setLowBandwidthMode } = useLowBandwidthMode()
  const { disableAvatarAnimations, setDisableAvatarAnimations } = useDisableAvatarAnimations()
  const { notificationListStyle, updateNotificationListStyle } = useUserPreferences()

  const handleLanguageChange = (value: TLanguage) => {
    i18n.changeLanguage(value)
    setLanguage(value)
  }

  return (
    <SettingsLayout ref={ref} index={index} page="reading" title={t('Reading')}>
      <SettingRow id="languages" label={t('Languages')}>
        <Select value={language} onValueChange={handleLanguageChange}>
          <SelectTrigger id="languages" className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(LocalizedLanguageNames).map(([key, value]) => (
              <SelectItem key={key} value={key}>
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SettingRow>
      {showRTLToggle && (
        <SettingSwitch
          id="rtl-mode"
          label={t('Right-to-left layout')}
          checked={isRTL}
          onChange={toggleRTL}
        />
      )}
      <SettingSwitch
        id="show-reads-in-profiles"
        label={t('Show reads in profiles', { defaultValue: 'Show reads in profiles' })}
        checked={!hideReadsInProfiles}
        onChange={(checked) => setHideReadsInProfiles(!checked)}
      />

      <SettingsSection title={t('Media and bandwidth')}>
        <SettingSwitch
          id="text-only-mode"
          label={t('Text Only Mode')}
          about={t('Replace images and videos with load links.')}
          checked={textOnlyMode}
          onChange={setTextOnlyMode}
        />
        <SettingSwitch
          id="slow-connection-mode"
          label={t('Slow Connection Mode')}
          about={t('Use only relay.damus.io and hide reactions.')}
          checked={lowBandwidthMode}
          onChange={setLowBandwidthMode}
        />
        <SettingSwitch
          id="disable-avatar-animations"
          label={t('Disable Avatar Animations')}
          about={t('Pause profile GIFs. GIFs in notes keep playing.')}
          checked={disableAvatarAnimations}
          onChange={setDisableAvatarAnimations}
        />
      </SettingsSection>

      <SettingsSection title={t('Notifications')}>
        <SettingChoice<TDistractionFreeMode>
          label={t('Distraction-Free Mode')}
          about={
            distractionFreeMode === DISTRACTION_FREE_MODE.FOCUS_MODE
              ? t('Hide badges, tab unread counts, and new-note prompts. Notifications still load.')
              : t('Show badges, tab unread counts, and new-note prompts.')
          }
          value={distractionFreeMode}
          onChange={setDistractionFreeMode}
          options={[
            { value: DISTRACTION_FREE_MODE.DRAIN_MY_TIME, label: t('Drain my time') },
            { value: DISTRACTION_FREE_MODE.FOCUS_MODE, label: t('Focus mode') }
          ]}
        />
        <SettingChoice<TNotificationStyle>
          label={t('Notification list style')}
          value={notificationListStyle}
          onChange={updateNotificationListStyle}
          options={[
            { value: NOTIFICATION_LIST_STYLE.DETAILED, label: t('Detailed') },
            { value: NOTIFICATION_LIST_STYLE.COMPACT, label: t('Compact') }
          ]}
        />
      </SettingsSection>
    </SettingsLayout>
  )
})
GeneralSettingsPage.displayName = 'GeneralSettingsPage'
export default GeneralSettingsPage
