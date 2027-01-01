import SuggestedRelay from '@/components/SuggestedRelay'
import relayRecommendationsService, {
  TRelayRecommendation
} from '@/services/relay-recommendations.service'
import { useNostr } from '@/providers/NostrProvider'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

type Props = {
  existingRelayUrls: string[]
  onAddRelay: (url: string) => void
  title?: string
  description?: string
  hideHeader?: boolean
}

export default function FollowsRelayRecommendations({
  existingRelayUrls,
  onAddRelay,
  title,
  description,
  hideHeader = false
}: Props) {
  const { t } = useTranslation()
  const { pubkey } = useNostr()
  const [recommendations, setRecommendations] = useState<TRelayRecommendation[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!pubkey) return

    const fetchRecommendations = async () => {
      setIsLoading(true)
      setError(null)
      try {
        const recs = await relayRecommendationsService.getRecommendationsWithHealth(pubkey, 15)
        setRecommendations(recs)
      } catch (err) {
        console.error('Failed to fetch relay recommendations:', err)
        setError(t('Failed to load recommendations'))
      } finally {
        setIsLoading(false)
      }
    }

    fetchRecommendations()
  }, [pubkey, t])

  if (!pubkey) return null

  // Filter out relays the user already has
  const filteredRecommendations = recommendations.filter(
    (rec) => !existingRelayUrls.includes(rec.url)
  )

  // Only show top recommendations (Great or Good health, or high follower count)
  const topRecommendations = filteredRecommendations
    .filter((rec) => {
      // Always show if many followers use it
      if (rec.followerCount >= 5) return true
      // Otherwise only show if health is good
      const health = rec.health?.status
      return health === 'great' || health === 'good'
    })
    .slice(0, 8)

  if (isLoading) {
    return (
      <p className="mt-4 text-muted-foreground" role="status">
        {t('Finding relays from your follows...')}
      </p>
    )
  }

  if (error) {
    return null
  }

  if (topRecommendations.length === 0) {
    return null
  }

  return (
    <div className="mt-4">
      {!hideHeader && (
        <p className="text-muted-foreground">
          {description || title || t('Recommended from follows')}
        </p>
      )}
      {topRecommendations.map((rec) => (
        <SuggestedRelay
          key={rec.url}
          url={rec.url}
          why={t('{{count}} people you follow use it', {
            count: rec.followerCount,
            defaultValue: '{{count}} people you follow use it',
            defaultValue_one: '{{count}} person you follow uses it'
          })}
          health={rec.health}
          onAdd={() => onAddRelay(rec.url)}
        />
      ))}
    </div>
  )
}
