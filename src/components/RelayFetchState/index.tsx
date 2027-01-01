import { cn } from '@/lib/utils'
import { useTranslation } from 'react-i18next'

type RelayFetchMode = 'loading' | 'slow' | 'not-found'

export default function RelayFetchState({
  mode,
  relayCount,
  onRetry,
  className
}: {
  mode: RelayFetchMode
  relayCount?: number
  onRetry?: () => void
  className?: string
}) {
  const { t } = useTranslation()
  const text =
    mode === 'loading'
      ? t('Loading from relays...')
      : mode === 'slow'
        ? t('This is taking longer than usual.', {
            defaultValue: 'This is taking longer than usual.'
          })
        : relayCount
          ? t('Nothing found on {{count}} relays.', {
              count: relayCount,
              defaultValue: 'Nothing found on {{count}} relays.'
            })
          : t('Nothing found yet.', { defaultValue: 'Nothing found yet.' })

  return (
    <div className={cn('q-end', className)} role="status">
      {text}{' '}
      {onRetry && mode !== 'loading' && (
        <button type="button" className="q-word" onClick={onRetry}>
          {t('Try again', { defaultValue: 'Try again' })}
        </button>
      )}
    </div>
  )
}
