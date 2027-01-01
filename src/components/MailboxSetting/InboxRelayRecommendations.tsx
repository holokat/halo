import SuggestedRelay from '@/components/SuggestedRelay'
import { useNostr } from '@/providers/NostrProvider'
import inboxRelayRecommendationsService, {
  TInboxRelayRecommendation
} from '@/services/inbox-relay-recommendations.service'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

type Props = {
  existingRelayUrls: string[]
  onAddRelay: (url: string) => void
  onAutoPickRelayUrls: (urls: string[]) => void
}

export default function InboxRelayRecommendations({
  existingRelayUrls,
  onAddRelay,
  onAutoPickRelayUrls
}: Props) {
  const { t } = useTranslation()
  const { pubkey } = useNostr()
  const [recommendations, setRecommendations] = useState<TInboxRelayRecommendation[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!pubkey) return

    let cancelled = false

    const fetchRecommendations = async () => {
      setIsLoading(true)
      setError(null)

      try {
        const nextRecommendations =
          await inboxRelayRecommendationsService.getRecommendedInboxRelays(pubkey, 6)
        if (!cancelled) {
          setRecommendations(nextRecommendations)
        }
      } catch (loadError) {
        console.error('Failed to load inbox relay recommendations:', loadError)
        if (!cancelled) {
          setError(t('Failed to load inbox relay recommendations.'))
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    void fetchRecommendations()

    return () => {
      cancelled = true
    }
  }, [pubkey, t])

  const filteredRecommendations = useMemo(
    () =>
      recommendations.filter((recommendation) => !existingRelayUrls.includes(recommendation.url)),
    [existingRelayUrls, recommendations]
  )

  const autoPickRelayUrls = useMemo(
    () => recommendations.slice(0, 3).map((recommendation) => recommendation.url),
    [recommendations]
  )

  if (!pubkey) {
    return null
  }

  if (isLoading) {
    return (
      <p className="mt-4 text-muted-foreground" role="status">
        {t('Finding healthy inbox relays...')}
      </p>
    )
  }

  if (error || recommendations.length === 0) {
    return null
  }

  if (filteredRecommendations.length === 0) {
    return (
      <p className="mt-4 text-muted-foreground">
        {t('Your current inbox relays already match the healthiest recommendations.')}
      </p>
    )
  }

  return (
    <div className="mt-6">
      <p>
        {t('Recommended inbox relays')}{' '}
        <button
          type="button"
          className="q-word ms-3"
          onClick={() => onAutoPickRelayUrls(autoPickRelayUrls)}
        >
          {t('Use top picks')}
        </button>
      </p>
      {filteredRecommendations.map((recommendation) => (
        <SuggestedRelay
          key={recommendation.url}
          url={recommendation.url}
          why={recommendation.reasons.slice(0, 2).join(', ')}
          health={recommendation.health}
          onAdd={() => onAddRelay(recommendation.url)}
        />
      ))}
    </div>
  )
}
