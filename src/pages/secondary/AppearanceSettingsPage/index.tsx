import { IconPaintBrush } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPaintBrush'
import { settingChanged, SettingRow, SettingsLayout, SettingsSection } from '@/components/Settings'
import ThemeSetting from '@/components/ThemeSetting'
import { SimpleUserAvatar } from '@/components/UserAvatar'
import Username from '@/components/Username'
import { PRIMARY_COLORS } from '@/constants'
import { ripple, scatter } from '@/lib/joy'
import { useNostr } from '@/providers/NostrProvider'
import { usePrimaryColor } from '@/providers/PrimaryColorProvider'
import { TPrimaryColor } from '@/types'
import { IconHeart } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconHeart'
import * as RadioGroup from '@radix-ui/react-radio-group'
import { CSSProperties, forwardRef, useRef } from 'react'
import { useTranslation } from 'react-i18next'

const AppearanceSettingsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()

  return (
    <SettingsLayout ref={ref} index={index} page="appearance" title={t('Appearance')}>
      <SettingsSection>
        <ThemeSetting />
      </SettingsSection>
      <SettingsSection>
        <AccentSetting />
      </SettingsSection>
    </SettingsLayout>
  )
})
AppearanceSettingsPage.displayName = 'AppearanceSettingsPage'
export default AppearanceSettingsPage

/** Every color Halo can wear, and a note wearing it. The chosen one opens into a halo. */
function AccentSetting() {
  const { t } = useTranslation()
  const { pubkey } = useNostr()
  const { primaryColor, setPrimaryColor } = usePrimaryColor()
  const heart = useRef<HTMLSpanElement>(null)
  const nameOf = (key: TPrimaryColor) =>
    t(PRIMARY_COLORS[key].name, { defaultValue: PRIMARY_COLORS[key].name })

  return (
    <SettingRow
      icon={IconPaintBrush}
      label={t('Accent color', { defaultValue: 'Accent color' })}
      about={t('Used for your likes and for what is new.', {
        defaultValue: 'Used for your likes and for what is new.'
      })}
      stack
    >
      <RadioGroup.Root
        className="s-swatches"
        aria-label={t('Accent color', { defaultValue: 'Accent color' })}
        value={primaryColor}
        onValueChange={(next) => {
          setPrimaryColor(next as TPrimaryColor)
          settingChanged()
          // Once the page has changed color, so it is seen in the new one.
          requestAnimationFrame(() => heart.current && scatter(heart.current, 7))
        }}
      >
        {Object.entries(PRIMARY_COLORS).map(([key, { dark }]) => (
          <RadioGroup.Item
            key={key}
            value={key}
            aria-label={nameOf(key as TPrimaryColor)}
            title={nameOf(key as TPrimaryColor)}
            style={{ '--swatch': `hsl(${dark})` } as CSSProperties}
            onClick={(event) => ripple(event.currentTarget, { size: 88, color: `hsl(${dark})` })}
          />
        ))}
      </RadioGroup.Root>
      <div className="s-sample" aria-hidden>
        {pubkey ? <SimpleUserAvatar userId={pubkey} size="normal" /> : <i />}
        <div>
          <p>
            {pubkey ? (
              <Username userId={pubkey} className="pointer-events-none font-semibold" />
            ) : (
              <b>Halo</b>
            )}
          </p>
          <p>
            {t('A little color goes a long way.', {
              defaultValue: 'A little color goes a long way.'
            })}
          </p>
          <span ref={heart}>
            <IconHeart />
            21
          </span>
        </div>
      </div>
    </SettingRow>
  )
}
