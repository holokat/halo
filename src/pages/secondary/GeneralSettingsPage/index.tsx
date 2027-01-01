import { IconAlignmentRight } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconAlignmentRight'
import { IconBell } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBell'
import { IconBookSimple } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBookSimple'
import { IconGif } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconGif'
import { IconListBullets } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconListBullets'
import { IconTextBlock } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconTextBlock'
import { IconTranslate } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconTranslate'
import { IconSpeedLow } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconSpeedLow'
import {
  SettingPictures,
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
import TranslationSettings from './TranslationSettings'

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
      <SettingsSection>
        <SettingRow id="languages" icon={IconTranslate} label={t('Languages')}>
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
            icon={IconAlignmentRight}
            label={t('Right-to-left layout')}
            checked={isRTL}
            onChange={toggleRTL}
          />
        )}
        <SettingSwitch
          id="show-reads-in-profiles"
          icon={IconBookSimple}
          label={t('Show reads in profiles', { defaultValue: 'Show reads in profiles' })}
          checked={!hideReadsInProfiles}
          onChange={(checked) => setHideReadsInProfiles(!checked)}
        />
      </SettingsSection>

      <TranslationSettings />

      <SettingsSection title={t('Media and bandwidth')}>
        <SettingSwitch
          id="text-only-mode"
          icon={IconTextBlock}
          label={t('Text Only Mode')}
          about={t('Replace images and videos with load links.')}
          checked={textOnlyMode}
          onChange={setTextOnlyMode}
        />
        <SettingSwitch
          id="slow-connection-mode"
          icon={IconSpeedLow}
          label={t('Slow Connection Mode')}
          about={t('Use only relay.damus.io and hide reactions.')}
          checked={lowBandwidthMode}
          onChange={setLowBandwidthMode}
        />
        <SettingSwitch
          id="disable-avatar-animations"
          icon={IconGif}
          label={t('Disable Avatar Animations')}
          about={t('Pause profile GIFs. GIFs in notes keep playing.')}
          checked={disableAvatarAnimations}
          onChange={setDisableAvatarAnimations}
        />
      </SettingsSection>

      <SettingsSection title={t('Notifications')}>
        <SettingPictures<TDistractionFreeMode>
          icon={IconBell}
          label={t('Distraction-Free Mode')}
          about={
            distractionFreeMode === DISTRACTION_FREE_MODE.FOCUS_MODE
              ? t('Hide badges, tab unread counts, and new-note prompts. Notifications still load.')
              : t('Show badges, tab unread counts, and new-note prompts.')
          }
          value={distractionFreeMode}
          onChange={setDistractionFreeMode}
          options={[
            {
              value: DISTRACTION_FREE_MODE.DRAIN_MY_TIME,
              label: t('Drain my time'),
              picture: (
                <span className="s-bell">
                  <IconBell />
                  <b>12</b>
                </span>
              )
            },
            {
              value: DISTRACTION_FREE_MODE.FOCUS_MODE,
              label: t('Focus mode'),
              picture: (
                <span className="s-bell">
                  <IconBell />
                </span>
              )
            }
          ]}
        />
        <SettingPictures<TNotificationStyle>
          icon={IconListBullets}
          label={t('Notification list style')}
          value={notificationListStyle}
          onChange={updateNotificationListStyle}
          options={[
            {
              value: NOTIFICATION_LIST_STYLE.DETAILED,
              label: t('Detailed'),
              picture: <TinyList rows={2} detailed />
            },
            {
              value: NOTIFICATION_LIST_STYLE.COMPACT,
              label: t('Compact'),
              picture: <TinyList rows={4} />
            }
          ]}
        />
      </SettingsSection>
    </SettingsLayout>
  )
})
GeneralSettingsPage.displayName = 'GeneralSettingsPage'
export default GeneralSettingsPage

function TinyList({ rows, detailed }: { rows: number; detailed?: boolean }) {
  return (
    <span className="s-list" data-detailed={detailed}>
      {Array.from({ length: rows }, (_, index) => (
        <span key={index}>
          <i />
          <span>
            <b />
            {detailed && <b />}
          </span>
        </span>
      ))}
    </span>
  )
}
