import HaloMark from '@/components/HaloMark'
import AboutInfoDialog from '@/components/AboutInfoDialog'
import { SETTINGS_PAGES, SettingsLayout, type TSettingsPage } from '@/components/Settings'
import SettingsEntry from '@/components/Settings/SettingsEntry'
import { useSettingsSummary } from '@/components/Settings/useSettingsSummary'
import { forwardRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const SettingsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()
  const summary = useSettingsSummary()
  const [aimed, setAimed] = useState<TSettingsPage>()

  return (
    <SettingsLayout ref={ref} index={index} title={t('Settings')} aimed={aimed} onAim={setAimed}>
      {SETTINGS_PAGES.map(({ key }) => (
        <SettingsEntry
          key={key}
          page={key}
          summary={summary[key]}
          aimed={aimed === key}
          onAim={setAimed}
        />
      ))}
      <AboutInfoDialog>
        <button type="button" className="s-entry">
          <span className="s-trail" aria-hidden>
            <i />
            <i />
            <i />
            <span className="s-disc">
              <HaloMark />
            </span>
          </span>
          <span className="s-text">
            <span>{t('About Halo', { defaultValue: 'About Halo' })}</span>
            <span>
              {t('What it is and who makes it', { defaultValue: 'What it is and who makes it' })}
            </span>
          </span>
          <span className="s-state">{import.meta.env.APP_VERSION}</span>
        </button>
      </AboutInfoDialog>
    </SettingsLayout>
  )
})

SettingsPage.displayName = 'SettingsPage'

export default SettingsPage
