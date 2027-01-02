import Username from '@/components/Username'
import UserAvatar from '@/components/UserAvatar'
import { FormattedTimestamp } from '@/components/FormattedTimestamp'
import { SecondaryPageLink } from '@/PageManager'
import { toArticle } from '@/lib/link'
import { NostrEvent } from 'nostr-tools'
import { useMemo, useState, useEffect } from 'react'
import { nip19 } from 'nostr-tools'
import localStorageService from '@/services/local-storage.service'
import { useTextOnlyMode } from '@/providers/TextOnlyModeProvider'
import { useMuteList } from '@/providers/MuteListProvider'
import { useFetchProfile } from '@/hooks'
import { isMentioningMutedUsers } from '@/lib/event'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useTranslation } from 'react-i18next'

export default function ArticleCard({ event }: { event: NostrEvent }) {
  const { t } = useTranslation()
  const { textOnlyMode } = useTextOnlyMode()
  const [shouldShowImage, setShouldShowImage] = useState(true)
  const [isRead, setIsRead] = useState(false)
  const { mutePubkeySet, hasMutedWords } = useMuteList()
  const { profile } = useFetchProfile(event.pubkey)
  const { hideContentMentioningMutedUsers } = useContentPolicy()

  const { title, summary, image, publishedAt, identifier } = useMemo(() => {
    const titleTag = event.tags.find((tag) => tag[0] === 'title')
    const summaryTag = event.tags.find((tag) => tag[0] === 'summary')
    const imageTag = event.tags.find((tag) => tag[0] === 'image')
    const publishedAtTag = event.tags.find((tag) => tag[0] === 'published_at')
    const dTag = event.tags.find((tag) => tag[0] === 'd')

    return {
      title: titleTag?.[1] || t('Untitled'),
      summary: summaryTag?.[1] || '',
      image: imageTag?.[1],
      publishedAt: publishedAtTag?.[1] ? parseInt(publishedAtTag[1]) : event.created_at,
      identifier: dTag?.[1] || ''
    }
  }, [event])

  const naddr = useMemo(() => {
    const dTag = event.tags.find((tag) => tag[0] === 'd')
    if (!dTag) return ''

    return nip19.naddrEncode({
      kind: 30023,
      pubkey: event.pubkey,
      identifier: dTag[1],
      relays: []
    })
  }, [event])

  // Check if article has been read
  useEffect(() => {
    setIsRead(localStorageService.isArticleRead(event.id))
  }, [event.id])

  // Extract first 200 chars from content if no summary
  const displaySummary = useMemo(() => {
    if (summary) return summary

    // Remove markdown formatting for preview
    const plainText = event.content
      .replace(/[#*_~`]/g, '')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      .trim()

    return plainText.length > 200 ? plainText.slice(0, 200) + '...' : plainText
  }, [summary, event.content])

  // Check if the article should be hidden due to muting
  const shouldHide = useMemo(() => {
    // Check if author is muted by pubkey
    if (mutePubkeySet.has(event.pubkey)) {
      return true
    }

    // Check if content mentions muted users
    if (hideContentMentioningMutedUsers && isMentioningMutedUsers(event, mutePubkeySet)) {
      return true
    }

    return hasMutedWords(event, title, profile?.username)
  }, [event, mutePubkeySet, hasMutedWords, profile, hideContentMentioningMutedUsers, title])

  // Hide the article if it should be muted
  if (shouldHide) {
    return null
  }

  const handleClick = () => {
    // Mark article as read when clicked
    localStorageService.markArticleAsRead(event.id)
    setIsRead(true)
  }

  return (
    <article className="q-article" data-read={isRead}>
      <div className="min-w-0 flex-1">
        <h2>
          <SecondaryPageLink to={toArticle(naddr)} onClick={handleClick}>
            {title}
          </SecondaryPageLink>
        </h2>
        {displaySummary && <p className="line-clamp-3">{displaySummary}</p>}
        <div className="qn-who mt-3 items-center">
          <UserAvatar userId={event.pubkey} className="q-face size-7" />
          <Username userId={event.pubkey} className="truncate" />
          <FormattedTimestamp timestamp={publishedAt} short className="shrink-0" />
          {isRead && <span>{t('Read', { defaultValue: 'Read' })}</span>}
        </div>
      </div>
      {!textOnlyMode && image && shouldShowImage && (
        <img src={image} alt="" loading="lazy" onError={() => setShouldShowImage(false)} />
      )}
    </article>
  )
}
