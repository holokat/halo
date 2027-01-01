import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export function RefreshButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation()
  const [refreshing, setRefreshing] = useState(false)

  return (
    <button
      type="button"
      className="q-w"
      disabled={refreshing}
      onClick={() => {
        setRefreshing(true)
        onClick()
        setTimeout(() => setRefreshing(false), 500)
      }}
    >
      {t('Refresh', { defaultValue: 'Refresh' })}
    </button>
  )
}
