import { SettingChip, SettingRow, SettingsSection, SettingSwitch } from '@/components/Settings'
import translateService from '@/services/translate'
import { IconArrowInbox } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowInbox'
import { IconEyeOpen } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconEyeOpen'
import { IconTranslate } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconTranslate'
import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

/** Croatian, Serbian and Bosnian share one model. */
const SHOWN_AS: Record<string, string> = { hbs: 'sh' }

/** Whether notes are translated, which languages are here, and which are left as they are. */
export default function TranslationSettings() {
  const { t, i18n } = useTranslation()
  useSyncExternalStore(translateService.subscribe, translateService.getVersion)
  const { on, leave } = translateService.getPreferences()
  const kept = translateService.getKept()

  useEffect(() => {
    void translateService.prepare().catch(() => undefined)
  }, [])

  const names = useMemo(
    () => new Intl.DisplayNames([i18n.language], { type: 'language' }),
    [i18n.language]
  )
  const nameOf = (language: string) => names.of(SHOWN_AS[language] ?? language) ?? language

  return (
    <SettingsSection title={t('Translation', { defaultValue: 'Translation' })}>
      <SettingSwitch
        id="translate-notes"
        icon={IconTranslate}
        label={t('Translate notes', { defaultValue: 'Translate notes' })}
        about={t(
          'Notes in other languages appear in yours. It happens on this device, so nothing you read is sent anywhere.',
          {
            defaultValue:
              'Notes in other languages appear in yours. It happens on this device, so nothing you read is sent anywhere.'
          }
        )}
        checked={on}
        onChange={(checked) => translateService.setPreferences({ on: checked })}
      />
      {kept.length > 0 && (
        <SettingRow
          icon={IconArrowInbox}
          label={t('On this device', { defaultValue: 'On this device' })}
          stack
        >
          <div className="s-chips">
            {kept.map(({ pair, from, to, size }) => {
              const name =
                to === 'en'
                  ? nameOf(from)
                  : t('{{from}} to {{to}}', {
                      from: nameOf(from),
                      to: nameOf(to),
                      defaultValue: '{{from}} to {{to}}'
                    })
              return (
                <SettingChip
                  key={pair}
                  name={name}
                  onRemove={() => void translateService.remove(pair)}
                >
                  {name}, {Math.round(size / 1_000_000)} MB
                </SettingChip>
              )
            })}
          </div>
        </SettingRow>
      )}
      {leave.length > 0 && (
        <SettingRow
          icon={IconEyeOpen}
          label={t('Left as written', { defaultValue: 'Left as written' })}
          stack
        >
          <div className="s-chips">
            {leave.map((language) => (
              <SettingChip
                key={language}
                name={nameOf(language)}
                onRemove={() =>
                  translateService.setPreferences({
                    leave: leave.filter((other) => other !== language)
                  })
                }
              >
                {nameOf(language)}
              </SettingChip>
            ))}
          </div>
        </SettingRow>
      )}
    </SettingsSection>
  )
}
