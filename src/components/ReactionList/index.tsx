import { useSecondaryPage } from '@/PageManager'
import { useNoteStatsById } from '@/hooks/useNoteStatsById'
import { getReactionDisplayEmoji } from '@/lib/reaction'
import { toProfile } from '@/lib/link'
import { useUserTrust } from '@/providers/UserTrustProvider'
import { Event } from 'nostr-tools'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Emoji from '../Emoji'
import { FormattedTimestamp } from '../FormattedTimestamp'
import UserAvatar from '../UserAvatar'
import Username from '../Username'

const SHOW_COUNT = 20

export default function ReactionList({ event }: { event: Event }) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { hideUntrustedInteractions, isUserTrustedForInteractions } = useUserTrust()
  const noteStats = useNoteStatsById(event.id)
  const filteredLikes = useMemo(() => {
    return (noteStats?.likes ?? [])
      .filter((like) => !hideUntrustedInteractions || isUserTrustedForInteractions(like.pubkey))
      .sort((a, b) => b.created_at - a.created_at)
  }, [noteStats, event.id, hideUntrustedInteractions, isUserTrustedForInteractions])

  const [showCount, setShowCount] = useState(SHOW_COUNT)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!bottomRef.current || filteredLikes.length <= showCount) return
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setShowCount((c) => c + SHOW_COUNT)
      },
      { rootMargin: '1000px 0px', threshold: 0.1 }
    )
    obs.observe(bottomRef.current)
    return () => obs.disconnect()
  }, [filteredLikes.length, showCount])

  return (
    <div>
      {filteredLikes.slice(0, showCount).map((like) => (
        <div
          key={like.id}
          className="qm-r cursor-pointer items-center"
          onClick={() => push(toProfile(like.pubkey))}
        >
          <UserAvatar userId={like.pubkey} className="q-face size-[--face]" />
          <div className="qm-n items-center">
            <Username userId={like.pubkey} className="qn-name" skeletonClassName="h-3" />
            <Emoji
              emoji={getReactionDisplayEmoji(like.emoji)}
              classNames={{ text: 'text-lg', img: 'size-5' }}
            />
            {like.bonusCount > 0 && <span className="text-primary">+{like.bonusCount}</span>}
            <FormattedTimestamp timestamp={like.created_at} className="shrink-0" short />
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
      {filteredLikes.length === 0 && <p className="qn-to">{t('No reactions yet')}</p>}
    </div>
  )
}
