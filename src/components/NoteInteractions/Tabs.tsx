import { useTranslation } from 'react-i18next'

export type TTabValue = 'replies' | 'quotes' | 'reactions' | 'reposts'

const TABS: { value: TTabValue; label: string }[] = [
  { value: 'replies', label: 'Replies' },
  { value: 'reposts', label: 'Reposts' },
  { value: 'reactions', label: 'Reactions' },
  { value: 'quotes', label: 'Quotes' }
]

export function Tabs({
  selectedTab,
  onTabChange
}: {
  selectedTab: TTabValue
  onTabChange: (tab: TTabValue) => void
}) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-wrap gap-x-5" role="tablist">
      {TABS.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          className="q-w"
          aria-selected={selectedTab === tab.value}
          onClick={() => onTabChange(tab.value)}
        >
          {t(tab.label)}
        </button>
      ))}
    </div>
  )
}
