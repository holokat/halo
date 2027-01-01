import { useSecondaryPage } from '@/PageManager'
import { useNoteStatsById } from '@/hooks/useNoteStatsById'
import { toProfile } from '@/lib/link'
import { useUserTrust } from '@/providers/UserTrustProvider'
import { Event } from 'nostr-tools'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FormattedTimestamp } from '../FormattedTimestamp'
import UserAvatar from '../UserAvatar'
import Username from '../Username'

const SHOW_COUNT = 20

export default function RepostList({ event }: { event: Event }) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { hideUntrustedInteractions, isUserTrustedForInteractions } = useUserTrust()
  const noteStats = useNoteStatsById(event.id)
  const filteredReposts = useMemo(() => {
    return (noteStats?.reposts ?? [])
      .filter((repost) => !hideUntrustedInteractions || isUserTrustedForInteractions(repost.pubkey))
      .sort((a, b) => b.created_at - a.created_at)
  }, [noteStats, event.id, hideUntrustedInteractions, isUserTrustedForInteractions])

  const [showCount, setShowCount] = useState(SHOW_COUNT)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!bottomRef.current || filteredReposts.length <= showCount) return
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setShowCount((c) => c + SHOW_COUNT)
      },
      { rootMargin: '1000px 0px', threshold: 0.1 }
    )
    obs.observe(bottomRef.current)
    return () => obs.disconnect()
  }, [filteredReposts.length, showCount])

  return (
    <div>
      {filteredReposts.slice(0, showCount).map((repost) => (
        <div
          key={repost.id}
          className="qm-r cursor-pointer items-center"
          onClick={() => push(toProfile(repost.pubkey))}
        >
          <UserAvatar userId={repost.pubkey} className="q-face size-[--face]" />
          <div className="qm-n items-center">
            <Username userId={repost.pubkey} className="qn-name" skeletonClassName="h-3" />
            <FormattedTimestamp timestamp={repost.created_at} className="shrink-0" short />
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
      {filteredReposts.length === 0 && <p className="qn-to">{t('No reposts yet')}</p>}
    </div>
  )
}
