import { Switch } from '@/components/ui/switch'
import DayLine from '@/components/Shell/DayLine'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import {
  toAppearanceSettings,
  toBackupSettings,
  toContentPrivacySettings,
  toFeedsSettings,
  toGeneralSettings,
  toKeysSettings,
  toPostSettings,
  toRelaySettings,
  toScheduledPostsSettings
} from '@/lib/link'
import { useSecondaryPage } from '@/PageManager'
import * as RadioGroup from '@radix-ui/react-radio-group'
import { forwardRef, ReactNode, useId } from 'react'
import { useTranslation } from 'react-i18next'

/** Every settings page, in the order they are listed. */
export const SETTINGS_PAGES = [
  {
    key: 'appearance',
    label: 'Appearance',
    about: 'Theme, text size, reading typeface and accent color',
    to: toAppearanceSettings
  },
  {
    key: 'reading',
    label: 'Reading',
    about: 'Language, photos, data use and how much Halo interrupts you',
    to: toGeneralSettings
  },
  {
    key: 'privacy',
    label: 'Privacy & safety',
    about: 'Who can reach you, spam, and muted words and hashtags',
    to: toContentPrivacySettings
  },
  {
    key: 'publishing',
    label: 'Publishing',
    about: 'Reactions, where photos are uploaded and when notes expire',
    to: toPostSettings
  },
  {
    key: 'scheduled',
    label: 'Scheduled posts',
    about: 'Notes waiting to go out',
    to: toScheduledPostsSettings
  },
  {
    key: 'network',
    label: 'Network',
    about: 'The relays Halo reads from and writes to',
    to: toRelaySettings
  },
  {
    key: 'feeds',
    label: 'Specialist feeds',
    about: 'Your interests, news sources and saved relays',
    to: toFeedsSettings
  },
  {
    key: 'keys',
    label: 'Keys',
    about: 'Your Account ID and how you sign in',
    to: toKeysSettings
  },
  {
    key: 'backup',
    label: 'Backup & sync',
    about: 'Export or restore your settings',
    to: toBackupSettings
  }
] as const

export type TSettingsPage = (typeof SETTINGS_PAGES)[number]['key']

/** A settings page: the other sections stay listed at the side. */
export const SettingsLayout = forwardRef<
  unknown,
  {
    index?: number
    page?: TSettingsPage
    title: string
    controls?: ReactNode
    children: ReactNode
  }
>(({ index, page, title, controls, children }, ref) => {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()

  return (
    <SecondaryPageLayout
      ref={ref}
      index={index}
      title={title}
      controls={controls}
      left={
        page ? (
          <nav className="q-sections" aria-label={t('Settings')}>
            {SETTINGS_PAGES.map(({ key, label, to }) => (
              <button
                key={key}
                type="button"
                className="q-w"
                aria-current={key === page ? 'page' : undefined}
                onClick={() => key !== page && push(to())}
              >
                {t(label, { defaultValue: label })}
              </button>
            ))}
          </nav>
        ) : (
          <DayLine />
        )
      }
    >
      <div className="q-col">{children}</div>
    </SecondaryPageLayout>
  )
})
SettingsLayout.displayName = 'SettingsLayout'

export function SettingsSection({ title, children }: { title?: ReactNode; children: ReactNode }) {
  return (
    <section className="q-set">
      {title && <h2>{title}</h2>}
      {children}
    </section>
  )
}

/** One setting: what it is on the left, its control on the right. */
export function SettingRow({
  id,
  label,
  about,
  stack,
  children
}: {
  id?: string
  label: ReactNode
  about?: ReactNode
  stack?: boolean
  children?: ReactNode
}) {
  return (
    <div className="q-setting" data-stack={stack}>
      <label htmlFor={id}>
        <span id={id && `${id}-label`}>{label}</span>
        {about && <span id={id && `${id}-about`}>{about}</span>}
      </label>
      {children && <div>{children}</div>}
    </div>
  )
}

export function SettingSwitch({
  id,
  label,
  about,
  checked,
  onChange,
  disabled
}: {
  id: string
  label: ReactNode
  about?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <SettingRow id={id} label={label} about={about}>
      <Switch
        id={id}
        aria-labelledby={`${id}-label`}
        aria-describedby={about ? `${id}-about` : undefined}
        className="relative before:absolute before:-inset-3"
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
      />
    </SettingRow>
  )
}

/** A few choices written out as words. The bright one is chosen. */
export function SettingChoice<T extends string>({
  label,
  about,
  value,
  onChange,
  options
}: {
  label: ReactNode
  about?: ReactNode
  value: T
  onChange: (value: T) => void
  options: { value: T; label: ReactNode }[]
}) {
  const id = useId()

  return (
    <div className="q-setting" data-stack="true">
      <div className="q-setting-text">
        <span id={id}>{label}</span>
        {about && <span id={`${id}-about`}>{about}</span>}
      </div>
      <RadioGroup.Root
        className="q-row mt-0"
        orientation="horizontal"
        aria-labelledby={id}
        aria-describedby={about ? `${id}-about` : undefined}
        value={value}
        onValueChange={(next) => onChange(next as T)}
      >
        {options.map((option) => (
          <RadioGroup.Item
            key={option.value}
            value={option.value}
            className="q-w"
            data-on={option.value === value}
          >
            {option.label}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  )
}
