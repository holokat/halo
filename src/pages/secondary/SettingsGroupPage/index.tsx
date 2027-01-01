import { SettingsLayout, type TSettingsPage } from '@/components/Settings'
import SettingsEntry from '@/components/Settings/SettingsEntry'
import { useSettingsSummary } from '@/components/Settings/useSettingsSummary'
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
    const summary = useSettingsSummary()
    const { title, pages } = GROUPS[group]

    return (
      <SettingsLayout ref={ref} index={index} title={t(title, { defaultValue: title })}>
        {pages.map((page) => (
          <SettingsEntry key={page} page={page} summary={summary[page]} />
        ))}
      </SettingsLayout>
    )
  }
)

SettingsGroupPage.displayName = 'SettingsGroupPage'

export default SettingsGroupPage
