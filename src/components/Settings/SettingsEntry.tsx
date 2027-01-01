import { useSecondaryPage } from '@/PageManager'
import { useTranslation } from 'react-i18next'
import { SettingsDisc } from '.'
import { SETTINGS_PAGES, type TSettingsPage } from './pages'
import { CSSProperties } from 'react'

/** A way into a settings page: its disc, its name, and how it is set now. */
export default function SettingsEntry({
  page,
  summary,
  aimed,
  onAim
}: {
  page: TSettingsPage
  summary?: string
  aimed?: boolean
  onAim?: (page?: TSettingsPage) => void
}) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { label, about, color, to } = SETTINGS_PAGES.find(({ key }) => key === page)!

  return (
    <button
      type="button"
      className="s-entry"
      style={{ '--s': color } as CSSProperties}
      data-aimed={aimed}
      onPointerEnter={() => onAim?.(page)}
      onPointerLeave={() => onAim?.()}
      onFocus={() => onAim?.(page)}
      onBlur={() => onAim?.()}
      onClick={() => push(to())}
    >
      <span className="s-trail" aria-hidden>
        <i />
        <i />
        <i />
        <SettingsDisc page={page} />
      </span>
      <span className="s-text">
        <span>{t(label, { defaultValue: label })}</span>
        <span>{t(about, { defaultValue: about })}</span>
      </span>
      {summary && <span className="s-state">{summary}</span>}
    </button>
  )
}
