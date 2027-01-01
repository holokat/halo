import relayHealthService, {
  TRelayHealthResult,
  TRelayHealthStatus
} from '@/services/relay-health.service'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

type RelayHealthBadgeProps = {
  url: string
  autoCheck?: boolean
  result?: TRelayHealthResult
}

const STATUS_LABELS: Record<Exclude<TRelayHealthStatus, 'checking'>, string> = {
  great: 'Great',
  good: 'Good',
  average: 'Average',
  poor: 'Poor',
  unreachable: 'Offline'
}

export default function RelayHealthBadge({ url, autoCheck = true, result }: RelayHealthBadgeProps) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<TRelayHealthStatus>('checking')
  const [latency, setLatency] = useState<number | undefined>(undefined)

  useEffect(() => {
    if (result) {
      setStatus(result.status)
      setLatency(result.latency)
      return
    }

    if (!autoCheck) return

    const cachedResult = relayHealthService.getCachedHealth(url)
    if (cachedResult) {
      setStatus(cachedResult.status)
      setLatency(cachedResult.latency)
      return
    }

    setStatus('checking')
    relayHealthService.checkRelayHealth(url).then((result) => {
      setStatus(result.status)
      setLatency(result.latency)
    })
  }, [url, autoCheck, result])

  if (status === 'checking') {
    return (
      <span className="text-muted-foreground" role="status">
        {t('Checking', { defaultValue: 'Checking' })}
      </span>
    )
  }

  return (
    <span
      className={status === 'unreachable' ? 'text-destructive' : 'text-muted-foreground'}
      title={latency !== undefined ? `${t('Latency')}: ${latency}ms` : t('Unable to connect')}
    >
      {t(STATUS_LABELS[status])}
    </span>
  )
}
