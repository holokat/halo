import { useSecondaryPage } from '@/PageManager'
import { BIG_RELAY_URLS, ExtendedKind } from '@/constants'
import { compareEvents } from '@/lib/event'
import { getStarsFromRelayReviewEvent } from '@/lib/event-metadata'
import { toRelayReviews } from '@/lib/link'
import { isSpamMarkedPubkey } from '@/lib/spam-filter'
import { useMuteList } from '@/providers/MuteListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import client from '@/services/client.service'
import { Filter, NostrEvent } from 'nostr-tools'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Stars from '../Stars'
import RelayReviewCard from './RelayReviewCard'
import ReviewEditor from './ReviewEditor'

export default function RelayReviewsPreview({ relayUrl }: { relayUrl: string }) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { pubkey, checkLogin } = useNostr()
  const { markedPubkeys } = useSpamFilter()
  const { hideUntrustedNotes, isUserTrusted } = useUserTrust()
  const { mutePubkeySet } = useMuteList()
  const [showEditor, setShowEditor] = useState(false)
  const [myReview, setMyReview] = useState<NostrEvent | null>(null)
  const [reviews, setReviews] = useState<NostrEvent[]>([])
  const [initialized, setInitialized] = useState(false)
  const { stars, count } = useMemo(() => {
    let totalStars = 0
    let totalCount = 0
    ;[myReview, ...reviews].forEach((evt) => {
      if (!evt) return
      const stars = getStarsFromRelayReviewEvent(evt)
      if (stars) {
        totalStars += stars
        totalCount += 1
      }
    })
    return {
      stars: totalCount > 0 ? +(totalStars / totalCount).toFixed(1) : 0,
      count: totalCount
    }
  }, [myReview, reviews])

  useEffect(() => {
    let cancelled = false

    const init = async () => {
      const filters: Filter[] = [
        { kinds: [ExtendedKind.RELAY_REVIEW], '#d': [relayUrl], limit: 100 }
      ]
      if (pubkey) {
        filters.push({ kinds: [ExtendedKind.RELAY_REVIEW], authors: [pubkey], '#d': [relayUrl] })
      }
      const events = await client.fetchEvents([relayUrl, ...BIG_RELAY_URLS], filters, {
        cache: true
      })
      if (cancelled) return

      const pubkeySet = new Set<string>()
      const reviews: NostrEvent[] = []
      let myReview: NostrEvent | null = null

      events.sort((a, b) => compareEvents(b, a))
      for (const evt of events) {
        if (
          isSpamMarkedPubkey(evt.pubkey, markedPubkeys) ||
          mutePubkeySet.has(evt.pubkey) ||
          pubkeySet.has(evt.pubkey) ||
          (hideUntrustedNotes && !isUserTrusted(evt.pubkey))
        ) {
          continue
        }
        const stars = getStarsFromRelayReviewEvent(evt)
        if (!stars) {
          continue
        }

        pubkeySet.add(evt.pubkey)
        if (evt.pubkey === pubkey) {
          myReview = evt
        } else {
          reviews.push(evt)
        }
      }

      setMyReview(myReview)
      setReviews(reviews)
      setInitialized(true)
    }
    void init()

    return () => {
      cancelled = true
    }
  }, [relayUrl, pubkey, markedPubkeys, mutePubkeySet, hideUntrustedNotes, isUserTrusted])

  const handleReviewed = (evt: NostrEvent) => {
    setMyReview(evt)
    setShowEditor(false)
  }

  return (
    <div>
      {count > 0 && (
        <div className="q-by">
          <Stars stars={stars} />
          <span>
            {t('{{stars}} from {{count}} reviews', {
              stars,
              count,
              defaultValue: '{{stars}} from {{count}} reviews'
            })}
          </span>
        </div>
      )}
      {myReview && <RelayReviewCard event={myReview} />}
      {reviews.slice(0, 5).map((evt) => (
        <RelayReviewCard key={evt.id} event={evt} />
      ))}
      {count === 0 && !showEditor && (
        <p className="text-muted-foreground" role="status">
          {initialized ? t('No reviews yet. Be the first to write one!') : t('Loading...')}
        </p>
      )}
      {showEditor && <ReviewEditor relayUrl={relayUrl} onReviewed={handleReviewed} />}
      <div className="q-row">
        {!showEditor && !myReview && (
          <button
            type="button"
            className="q-word"
            onClick={() => checkLogin(() => setShowEditor(true))}
          >
            {t('Write a review')}
          </button>
        )}
        {reviews.length > 5 && (
          <button type="button" className="q-word" onClick={() => push(toRelayReviews(relayUrl))}>
            {t('View more reviews')}
          </button>
        )}
      </div>
    </div>
  )
}
