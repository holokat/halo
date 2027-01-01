import { useNoteStatsById } from '@/hooks/useNoteStatsById'
import { summarizeReactions } from '@/lib/reaction'
import { cn } from '@/lib/utils'
import { useNostr } from '@/providers/NostrProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import { TEmoji } from '@/types'
import { Event } from 'nostr-tools'
import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Emoji from '../Emoji'
import { beginOptimisticReaction } from './reaction'
import { formatCount } from './utils'

export default function Likes({ event }: { event: Event }) {
  const { t } = useTranslation()
  const { pubkey, checkLogin, signEvent } = useNostr()
  const { hideUntrustedInteractions, isUserTrustedForInteractions } = useUserTrust()
  const noteStats = useNoteStatsById(event.id)
  const [liking, setLiking] = useState<string | null>(null)
  const publishInFlightRef = useRef(false)

  const likes = useMemo(() => {
    const trustedLikes = hideUntrustedInteractions
      ? noteStats?.likes?.filter((item) => isUserTrustedForInteractions(item.pubkey))
      : noteStats?.likes

    if (!trustedLikes) return []

    return summarizeReactions(trustedLikes)
  }, [noteStats, hideUntrustedInteractions, isUserTrustedForInteractions])

  if (!likes.length) return null

  const like = async (key: string, emoji: TEmoji | string) => {
    checkLogin(async () => {
      if (liking || publishInFlightRef.current || !pubkey) return

      setLiking(key)
      publishInFlightRef.current = true

      try {
        const { publishTask } = beginOptimisticReaction(event, emoji, pubkey, signEvent)
        setLiking(null)
        void publishTask
          .catch((error) => {
            console.error('like failed', error)
          })
          .finally(() => {
            publishInFlightRef.current = false
          })
      } catch (error) {
        console.error('like failed', error)
        setLiking(null)
        publishInFlightRef.current = false
      }
    })
  }

  return (
    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[14.5px] text-muted-foreground">
      {likes.map(({ key, emoji, pubkeys, weight }) => {
        const mine = !!pubkey && pubkeys.has(pubkey)
        return (
          <button
            key={key}
            type="button"
            className={cn(
              'flex min-h-8 items-center gap-2 tabular-nums',
              mine ? 'text-primary' : 'enabled:hover:text-foreground'
            )}
            disabled={mine || liking === key}
            title={t('React')}
            onClick={(e) => {
              e.stopPropagation()
              void like(key, emoji)
            }}
          >
            <Emoji emoji={emoji} classNames={{ img: 'size-4', text: 'text-base' }} />
            {formatCount(weight)}
          </button>
        )
      })}
    </div>
  )
}
