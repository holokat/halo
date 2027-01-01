import { isCalm } from '@/lib/joy'
import { IconArrowRotateClockwise } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowRotateClockwise'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

export function RefreshButton({ onClick }: { onClick: () => void }) {
  const { t } = useTranslation()
  const [refreshing, setRefreshing] = useState(false)
  const button = useRef<HTMLButtonElement>(null)
  const label = t('Refresh', { defaultValue: 'Refresh' })

  return (
    <button
      ref={button}
      type="button"
      className="q-i q-i-small"
      data-tip={label}
      aria-label={label}
      disabled={refreshing}
      onClick={() => {
        setRefreshing(true)
        if (!isCalm()) {
          button.current
            ?.querySelector('svg')
            ?.animate([{ transform: 'none' }, { transform: 'rotate(360deg)' }], {
              duration: 600,
              easing: 'cubic-bezier(0.3, 0.1, 0.2, 1)'
            })
        }
        onClick()
        setTimeout(() => setRefreshing(false), 600)
      }}
    >
      <IconArrowRotateClockwise size={20} aria-hidden />
    </button>
  )
}
