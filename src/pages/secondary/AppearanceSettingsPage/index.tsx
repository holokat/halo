import { SettingChoice, SettingRow, SettingsLayout } from '@/components/Settings'
import ThemeSetting from '@/components/ThemeSetting'
import { Slider } from '@/components/ui/slider'
import { FONT_FAMILIES, FONT_SIZES, PRIMARY_COLORS } from '@/constants'
import { useFontFamily } from '@/providers/FontFamilyProvider'
import { useFontSize } from '@/providers/FontSizeProvider'
import { usePrimaryColor } from '@/providers/PrimaryColorProvider'
import { TFontFamily, TPrimaryColor } from '@/types'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'

const AppearanceSettingsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()
  const { fontSize, setFontSize } = useFontSize()
  const { fontFamily, setFontFamily } = useFontFamily()
  const { primaryColor, setPrimaryColor } = usePrimaryColor()

  return (
    <SettingsLayout ref={ref} index={index} page="appearance" title={t('Appearance')}>
      <ThemeSetting />
      <SettingRow id="font-size" label={t('Font size')} stack>
        <Slider
          id="font-size"
          aria-label={t('Font size')}
          className="max-w-sm py-3"
          min={0}
          max={FONT_SIZES.length - 1}
          step={1}
          value={[FONT_SIZES.indexOf(fontSize as (typeof FONT_SIZES)[number])]}
          onValueChange={([value]) => setFontSize(FONT_SIZES[value])}
        />
        <p className="qr mt-4">
          {t('This is how a note will look.', { defaultValue: 'This is how a note will look.' })}
        </p>
      </SettingRow>
      <SettingChoice<TFontFamily>
        label={t('Reading typeface', { defaultValue: 'Reading typeface' })}
        value={fontFamily}
        onChange={setFontFamily}
        options={Object.entries(FONT_FAMILIES).map(([key, { name, value }]) => ({
          value: key as TFontFamily,
          label: <span style={{ fontFamily: value }}>{name}</span>
        }))}
      />
      <SettingChoice<TPrimaryColor>
        label={t('Accent color', { defaultValue: 'Accent color' })}
        about={t('Used for your likes and for what is new.', {
          defaultValue: 'Used for your likes and for what is new.'
        })}
        value={primaryColor}
        onChange={setPrimaryColor}
        options={Object.entries(PRIMARY_COLORS).map(([key, { name, dark }]) => ({
          value: key as TPrimaryColor,
          label: (
            <span className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="size-3 rounded-full"
                style={{ background: `hsl(${dark})` }}
              />
              {t(name, { defaultValue: name })}
            </span>
          )
        }))}
      />
    </SettingsLayout>
  )
})
AppearanceSettingsPage.displayName = 'AppearanceSettingsPage'
export default AppearanceSettingsPage
