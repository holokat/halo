import { forwardRef, type ButtonHTMLAttributes } from 'react'

/** One line of a settings list: its name, set large, and what is inside. */
const SettingsListItem = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & {
    label: string
    description?: string
  }
>(({ label, description, ...props }, ref) => (
  <button ref={ref} type="button" className="q-entry" {...props}>
    <span>{label}</span>
    {description && <span>{description}</span>}
  </button>
))

SettingsListItem.displayName = 'SettingsListItem'

export default SettingsListItem
