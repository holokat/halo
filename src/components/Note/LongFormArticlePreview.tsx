import { getLongFormArticleMetadataFromEvent } from '@/lib/event-metadata'
import { toNoteList } from '@/lib/link'
import { cn } from '@/lib/utils'
import { useSecondaryPage } from '@/PageManager'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useTextOnlyMode } from '@/providers/TextOnlyModeProvider'
import { Event, kinds } from 'nostr-tools'
import { useMemo } from 'react'
import Image from '../Image'
import { useTranslation } from 'react-i18next'

export default function LongFormArticlePreview({
  event,
  className
}: {
  event: Event
  className?: string
}) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { autoLoadMedia } = useContentPolicy()
  const { textOnlyMode } = useTextOnlyMode()
  const metadata = useMemo(() => getLongFormArticleMetadataFromEvent(event), [event])
  const readingTimeMinutes = useMemo(() => {
    const wordCount = event.content.trim().split(/\s+/).filter(Boolean).length
    return Math.max(1, Math.round(wordCount / 220))
  }, [event.content])
  const publishedAt = useMemo(() => {
    const tagValue = event.tags.find(([tagName]) => tagName === 'published_at')?.[1]
    const parsedTimestamp = Number.parseInt(tagValue || '', 10)
    return Number.isFinite(parsedTimestamp) && parsedTimestamp > 0
      ? parsedTimestamp
      : event.created_at
  }, [event])
  const publishedAtLabel = useMemo(() => {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(new Date(publishedAt * 1000))
  }, [publishedAt])
  const shouldShowImage = Boolean(metadata.image && autoLoadMedia && !textOnlyMode)

  return (
    <div className={cn('q-embed', className)}>
      {shouldShowImage && metadata.image && (
        <Image
          image={{ url: metadata.image, pubkey: event.pubkey }}
          className="q-embed-photo"
          hideIfError
        />
      )}
      <div className="q-title-sm line-clamp-3">{metadata.title}</div>
      {metadata.summary && <p className="line-clamp-3">{metadata.summary}</p>}
      <div className="q-row">
        <span>
          {t('{{minutes}} min read', {
            minutes: readingTimeMinutes,
            defaultValue: '{{minutes}} min read'
          })}
        </span>
        <span>{publishedAtLabel}</span>
        {metadata.tags.slice(0, 3).map((tag) => (
          <button
            key={tag}
            type="button"
            className="q-w max-w-32 truncate"
            onClick={(e) => {
              e.stopPropagation()
              push(toNoteList({ hashtag: tag, kinds: [kinds.LongFormArticle] }))
            }}
          >
            #{tag}
          </button>
        ))}
      </div>
    </div>
  )
}
