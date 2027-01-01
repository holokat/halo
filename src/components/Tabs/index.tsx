import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

type TabDefinition = {
  value: string
  label: string
}

/** A row of words: the bright one is where you are. */
export default function Tabs({
  tabs,
  value,
  onTabChange,
  options = null
}: {
  tabs: TabDefinition[]
  value: string
  onTabChange?: (tab: string) => void
  options?: ReactNode
}) {
  const { t } = useTranslation()

  return (
    <div className="q-tabs">
      <div role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            className="q-w"
            aria-selected={value === tab.value}
            onClick={() => onTabChange?.(tab.value)}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>
      {options && <div>{options}</div>}
    </div>
  )
}
