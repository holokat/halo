import { IconStar as FilledStar } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconStar'
import { Textarea } from '@/components/ui/textarea'
import { createRelayReviewDraftEvent } from '@/lib/draft-event'
import { useNostr } from '@/providers/NostrProvider'
import { IconStar as Star } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconStar'
import { NostrEvent } from 'nostr-tools'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

export default function ReviewEditor({
  relayUrl,
  onReviewed
}: {
  relayUrl: string
  onReviewed: (evt: NostrEvent) => void
}) {
  const { t } = useTranslation()
  const { publish } = useNostr()
  const [stars, setStars] = useState(0)
  const [hoverStars, setHoverStars] = useState(0)
  const [review, setReview] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const canSubmit = useMemo(() => stars > 0 && !!review.trim(), [stars, review])

  const submit = async () => {
    if (!canSubmit) return

    setSubmitting(true)
    try {
      const draftEvent = createRelayReviewDraftEvent(relayUrl, review, stars)
      const evt = await publish(draftEvent)
      onReviewed(evt)
    } catch (error) {
      if (error instanceof AggregateError) {
        error.errors.forEach((e) => toast.error(`${t('Failed to review')}: ${e.message}`))
      } else if (error instanceof Error) {
        toast.error(`${t('Failed to review')}: ${error.message}`)
      }
      console.error(error)
      return
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mt-5 grid gap-3">
      <div
        className="flex"
        role="radiogroup"
        aria-label={t('Stars', { defaultValue: 'Stars' })}
        onMouseLeave={() => setHoverStars(0)}
      >
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={stars === n}
            aria-label={t('{{count}} stars', { count: n, defaultValue: '{{count}} stars' })}
            className="py-2 pe-2"
            onMouseEnter={() => setHoverStars(n)}
            onClick={() => setStars(n)}
          >
            {n <= (hoverStars || stars) ? (
              <FilledStar className="size-6" />
            ) : (
              <Star className="size-6 text-muted-foreground" />
            )}
          </button>
        ))}
      </div>
      <Textarea
        className="min-h-28"
        placeholder={t('What is it like to use?', { defaultValue: 'What is it like to use?' })}
        value={review}
        onChange={(e) => setReview(e.target.value)}
      />
      <div className="q-row mt-0">
        <button
          type="button"
          className="q-act"
          disabled={!canSubmit || submitting}
          onClick={submit}
        >
          {submitting ? t('Sending', { defaultValue: 'Sending' }) : t('Submit')}
        </button>
      </div>
    </div>
  )
}
