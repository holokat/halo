import AboutInfoDialog from '@/components/AboutInfoDialog'
import { SETTINGS_PAGES, SettingsLayout } from '@/components/Settings'
import SettingsListItem from '@/components/SettingsListItem'
import { useSecondaryPage } from '@/PageManager'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'

const SettingsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()

  return (
    <SettingsLayout ref={ref} index={index} title={t('Settings')}>
      {SETTINGS_PAGES.map(({ key, label, about, to }) => (
        <SettingsListItem
          key={key}
          label={t(label, { defaultValue: label })}
          description={t(about, { defaultValue: about })}
          onClick={() => push(to())}
        />
      ))}
      <AboutInfoDialog>
        <SettingsListItem
          label={t('About')}
          description={t('Version {{version}}', {
            version: import.meta.env.APP_VERSION,
            defaultValue: 'Version {{version}}'
          })}
        />
      </AboutInfoDialog>
    </SettingsLayout>
  )
})

SettingsPage.displayName = 'SettingsPage'

export default SettingsPage
