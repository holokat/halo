import { SettingPictures } from '@/components/Settings'
import { usePageTheme } from '@/providers/PageThemeProvider'
import { useTheme } from '@/providers/ThemeProvider'
import { IconSun } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconSun'
import { useTranslation } from 'react-i18next'

type TLook = 'dark' | 'black' | 'light' | 'system'

/** Halo, very small: a halo, a name, and a note with a like. */
function TinyHalo({ look }: { look: Exclude<TLook, 'system'> }) {
  return (
    <span className="s-tiny" data-look={look}>
      <i />
      <span>
        <b />
        <b />
        <b />
      </span>
      <em />
    </span>
  )
}

export default function ThemeSetting() {
  const { t } = useTranslation()
  const { themeSetting, setThemeSetting } = useTheme()
  const { pageTheme, setPageTheme } = usePageTheme()
  const look: TLook = pageTheme === 'pure-black' ? 'black' : themeSetting

  return (
    <SettingPictures<TLook>
      icon={IconSun}
      label={t('Theme')}
      value={look}
      onChange={(next) => {
        setPageTheme(next === 'black' ? 'pure-black' : 'default')
        setThemeSetting(next === 'black' ? 'dark' : next)
      }}
      options={[
        { value: 'dark', label: t('Dark'), picture: <TinyHalo look="dark" /> },
        { value: 'black', label: t('Black'), picture: <TinyHalo look="black" /> },
        { value: 'light', label: t('Light'), picture: <TinyHalo look="light" /> },
        {
          value: 'system',
          label: t('System'),
          picture: (
            <>
              <TinyHalo look="dark" />
              <TinyHalo look="light" />
            </>
          )
        }
      ]}
    />
  )
}
