import { IconArrowLeft } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowLeft'
import { cn } from '@/lib/utils'
import { useTranslation } from 'react-i18next'

/** Just an arrow. Its name is there for screen readers and on hover. */
export default function BackArrow({
  onClick,
  label,
  className
}: {
  onClick: () => void
  label?: string
  className?: string
}) {
  const { t } = useTranslation()
  const name = label ?? t('Back', { defaultValue: 'Back' })

  return (
    <button
      type="button"
      className={cn('q-back', className)}
      aria-label={name}
      title={name}
      onClick={onClick}
    >
      <IconArrowLeft size={24} className="rtl:-scale-x-100" aria-hidden />
    </button>
  )
}
