import { SETTINGS_PAGES, SettingsLayout, type TSettingsPage } from '@/components/Settings'
import SettingsListItem from '@/components/SettingsListItem'
import { useSecondaryPage } from '@/PageManager'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'

type TSettingsGroup = 'account-security' | 'advanced'

const GROUPS: Record<TSettingsGroup, { title: string; pages: TSettingsPage[] }> = {
  'account-security': { title: 'Account & security', pages: ['keys', 'backup'] },
  advanced: { title: 'Advanced', pages: ['network', 'publishing', 'feeds', 'scheduled'] }
}

/** Older links lead to these groups, so each still lists its pages. */
const SettingsGroupPage = forwardRef(
  ({ index, group }: { index?: number; group: TSettingsGroup }, ref) => {
    const { t } = useTranslation()
    const { push } = useSecondaryPage()
    const { title, pages } = GROUPS[group]

    return (
      <SettingsLayout ref={ref} index={index} title={t(title, { defaultValue: title })}>
        {SETTINGS_PAGES.filter(({ key }) => pages.includes(key)).map(
          ({ key, label, about, to }) => (
            <SettingsListItem
              key={key}
              label={t(label, { defaultValue: label })}
              description={t(about, { defaultValue: about })}
              onClick={() => push(to())}
            />
          )
        )}
      </SettingsLayout>
    )
  }
)

SettingsGroupPage.displayName = 'SettingsGroupPage'

export default SettingsGroupPage
