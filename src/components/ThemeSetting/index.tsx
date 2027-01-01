import { SettingChoice } from '@/components/Settings'
import { usePageTheme } from '@/providers/PageThemeProvider'
import { useTheme } from '@/providers/ThemeProvider'
import { useTranslation } from 'react-i18next'

type TLook = 'dark' | 'black' | 'light' | 'system'

export default function ThemeSetting() {
  const { t } = useTranslation()
  const { themeSetting, setThemeSetting } = useTheme()
  const { pageTheme, setPageTheme } = usePageTheme()
  const look: TLook = pageTheme === 'pure-black' ? 'black' : themeSetting

  return (
    <SettingChoice<TLook>
      label={t('Theme')}
      value={look}
      onChange={(next) => {
        setPageTheme(next === 'black' ? 'pure-black' : 'default')
        setThemeSetting(next === 'black' ? 'dark' : next)
      }}
      options={[
        { value: 'dark', label: t('Dark') },
        { value: 'black', label: t('Black') },
        { value: 'light', label: t('Light') },
        { value: 'system', label: t('System') }
      ]}
    />
  )
}
