import PageTitle from '@/components/PageTitle'
import { Switch } from '@/components/ui/switch'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import { cn } from '@/lib/utils'
import { useSecondaryPage } from '@/PageManager'
import '@/styles/settings.css'
import { IconCrossSmall } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCrossSmall'
import * as RadioGroup from '@radix-ui/react-radio-group'
import {
  ButtonHTMLAttributes,
  ComponentType,
  CSSProperties,
  forwardRef,
  ReactNode,
  useId,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import { useTranslation } from 'react-i18next'
import { SETTINGS_PAGES, type TSettingsPage } from './pages'
import SettingsStage, { settingChanged } from './SettingsStage'

export { SETTINGS_PAGES, settingChanged, type TSettingsPage }

export type TSettingIcon = ComponentType<{ size?: number; className?: string }>

/** A solid disc in a page's colour. It travels with you from the list to the top of its page. */
export function SettingsDisc({ page, landing }: { page: TSettingsPage; landing?: boolean }) {
  const { icon: Icon, color, key } = SETTINGS_PAGES.find(({ key }) => key === page)!
  return (
    <span
      className="s-disc"
      style={{ '--s': color } as CSSProperties}
      {...{ [landing ? 'data-land-face' : 'data-face']: `settings-${key}` }}
      aria-hidden
    >
      <Icon />
    </span>
  )
}

/** A settings page: the other sections stay listed at the side. */
export const SettingsLayout = forwardRef<
  unknown,
  {
    index?: number
    page?: TSettingsPage
    title: string
    controls?: ReactNode
    aimed?: TSettingsPage
    onAim?: (page?: TSettingsPage) => void
    children: ReactNode
  }
>(({ index, page, title, controls, aimed, onAim, children }, ref) => {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const color = SETTINGS_PAGES.find(({ key }) => key === page)?.color

  return (
    <SecondaryPageLayout
      ref={ref}
      index={index}
      title={
        page ? (
          <span className="s-title">
            <SettingsDisc page={page} landing />
            <PageTitle>{title}</PageTitle>
          </span>
        ) : (
          title
        )
      }
      controls={controls}
      right={<SettingsStage page={page} aimed={aimed} onAim={onAim} />}
      left={
        page && (
          <nav className="s-nav" aria-label={t('Settings')}>
            {SETTINGS_PAGES.map(({ key, label, to }) => (
              <button
                key={key}
                type="button"
                aria-current={key === page ? 'page' : undefined}
                onClick={() => key !== page && push(to())}
              >
                <SettingsDisc page={key} />
                <span>{t(label, { defaultValue: label })}</span>
              </button>
            ))}
          </nav>
        )
      }
    >
      <div
        className="q-col s-page"
        style={{ '--s': color ?? 'var(--ink)' } as CSSProperties}
        data-settings={page ?? 'home'}
      >
        {children}
      </div>
    </SecondaryPageLayout>
  )
})
SettingsLayout.displayName = 'SettingsLayout'

/** A card of settings that belong together. */
export function SettingsSection({
  title,
  className,
  children
}: {
  title?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className="s-section">
      {title && <h2>{title}</h2>}
      <div className={cn('s-card', className)}>{children}</div>
    </section>
  )
}

function SettingText({
  id,
  icon: Icon,
  label,
  about
}: {
  id?: string
  icon?: TSettingIcon
  label: ReactNode
  about?: ReactNode
}) {
  return (
    <>
      {Icon && <Icon className="s-icon" />}
      <span className="s-text">
        <span id={id && `${id}-label`}>{label}</span>
        {about && <span id={id && `${id}-about`}>{about}</span>}
      </span>
    </>
  )
}

/** One setting: what it is on the left, its control on the right. */
export function SettingRow({
  id,
  icon,
  label,
  about,
  stack,
  children
}: {
  id?: string
  icon?: TSettingIcon
  label: ReactNode
  about?: ReactNode
  stack?: boolean
  children?: ReactNode
}) {
  return (
    <div className="s-setting" data-stack={stack} data-icon={!!icon}>
      <label className="s-what" htmlFor={id}>
        <SettingText id={id} icon={icon} label={label} about={about} />
      </label>
      {children && <div className="s-control">{children}</div>}
    </div>
  )
}

export function SettingSwitch({
  id,
  icon,
  label,
  about,
  checked,
  onChange,
  disabled
}: {
  id: string
  icon?: TSettingIcon
  label: ReactNode
  about?: ReactNode
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  return (
    <SettingRow id={id} icon={icon} label={label} about={about}>
      <Switch
        id={id}
        aria-labelledby={`${id}-label`}
        aria-describedby={about ? `${id}-about` : undefined}
        className="relative before:absolute before:-inset-3"
        checked={checked}
        onCheckedChange={(next) => {
          onChange(next)
          settingChanged()
        }}
        disabled={disabled}
      />
    </SettingRow>
  )
}

type TChoice<T extends string> = { value: T; label: ReactNode; icon?: TSettingIcon }

/** A few choices side by side. The colour slides to the one you choose. */
export function SettingChoice<T extends string>({
  icon,
  label,
  about,
  value,
  onChange,
  options
}: {
  icon?: TSettingIcon
  label: ReactNode
  about?: ReactNode
  value: T
  onChange: (value: T) => void
  options: TChoice<T>[]
}) {
  const id = useId()
  const group = useRef<HTMLDivElement>(null)
  const [thumb, setThumb] = useState<CSSProperties>()

  useLayoutEffect(() => {
    const element = group.current
    if (!element) return
    const measure = () => {
      const chosen = element.querySelector<HTMLElement>('[data-state="checked"]')
      if (!chosen?.offsetWidth) return
      setThumb({
        width: chosen.offsetWidth,
        height: chosen.offsetHeight,
        transform: `translate(${chosen.offsetLeft}px, ${chosen.offsetTop}px)`
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [value, options.length])

  return (
    <div className="s-setting" data-stack="true" data-icon={!!icon}>
      <div className="s-what">
        <SettingText id={id} icon={icon} label={label} about={about} />
      </div>
      <div className="s-control">
        <RadioGroup.Root
          ref={group}
          className="s-seg"
          orientation="horizontal"
          aria-labelledby={`${id}-label`}
          aria-describedby={about ? `${id}-about` : undefined}
          value={value}
          onValueChange={(next) => {
            onChange(next as T)
            settingChanged()
          }}
        >
          {thumb && <i style={thumb} aria-hidden />}
          {options.map(({ value, label, icon: Icon }) => (
            <RadioGroup.Item key={value} value={value}>
              {Icon && <Icon />}
              {label}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </div>
    </div>
  )
}

/** Choices you can see: each is a small picture of what you get. */
export function SettingPictures<T extends string>({
  icon,
  label,
  about,
  value,
  onChange,
  options
}: {
  icon?: TSettingIcon
  label: ReactNode
  about?: ReactNode
  value: T
  onChange: (value: T) => void
  options: { value: T; label: ReactNode; picture: ReactNode }[]
}) {
  const id = useId()

  return (
    <div className="s-setting" data-stack="true" data-icon={!!icon}>
      <div className="s-what">
        <SettingText id={id} icon={icon} label={label} about={about} />
      </div>
      <div className="s-control">
        <RadioGroup.Root
          className="s-pictures"
          aria-labelledby={`${id}-label`}
          aria-describedby={about ? `${id}-about` : undefined}
          value={value}
          onValueChange={(next) => {
            onChange(next as T)
            settingChanged()
          }}
          style={{ '--count': options.length } as CSSProperties}
        >
          {options.map(({ value, label, picture }) => (
            <RadioGroup.Item key={value} value={value}>
              <span className="s-picture" aria-hidden>
                {picture}
              </span>
              <span className="s-picture-name">
                <i />
                {label}
              </span>
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      </div>
    </div>
  )
}

/** Something to do on a settings page. The main one wears the page's colour. */
export const SettingAction = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { icon?: TSettingIcon; kind?: 'main' | 'danger' }
>(({ icon: Icon, kind, className, children, ...props }, ref) => (
  <button ref={ref} type="button" className={cn('s-act', className)} data-kind={kind} {...props}>
    {Icon && <Icon />}
    <span>{children}</span>
  </button>
))
SettingAction.displayName = 'SettingAction'

/** Takes one thing off a list. */
export function RemoveButton({
  name,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { name?: string }) {
  const { t } = useTranslation()
  const label = name ? t('Remove {{name}}', { name, defaultValue: 'Remove {{name}}' }) : t('Remove')

  return (
    <button type="button" className="s-remove" aria-label={label} title={t('Remove')} {...props}>
      <IconCrossSmall />
    </button>
  )
}

/** Short words kept in a list, each with its own way out. */
export function SettingChip({
  children,
  name,
  extra,
  onRemove
}: {
  children: ReactNode
  name: string
  extra?: ReactNode
  onRemove: () => void
}) {
  return (
    <span className="s-chip">
      <span>{children}</span>
      {extra}
      <RemoveButton name={name} onClick={onRemove} />
    </span>
  )
}

/** Nothing here yet, said kindly: an empty halo and what to do next. */
export function SettingsEmpty({
  icon: Icon,
  children,
  action
}: {
  icon: TSettingIcon
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="s-empty">
      <span aria-hidden>
        <Icon />
      </span>
      <p>{children}</p>
      {action}
    </div>
  )
}
