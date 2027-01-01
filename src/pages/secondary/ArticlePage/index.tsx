import { withoutRepeatedTitle } from '@/lib/article-title'
import Username from '@/components/Username'
import UserAvatar from '@/components/UserAvatar'
import { FormattedTimestamp } from '@/components/FormattedTimestamp'
import NoteInteractions from '@/components/NoteInteractions'
import ImageWithLightbox from '@/components/ImageWithLightbox'
import NoteStats from '@/components/NoteStats'
import ArticleOptions from '@/components/ArticleOptions'
import SpamMarkedNotice from '@/components/SpamMarkedNotice'
import { Skeleton } from '@/components/ui/skeleton'
import RelayFetchState from '@/components/RelayFetchState'
import { useFetchEvent, useFetchProfile } from '@/hooks'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import { forwardRef, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'
import rehypeSanitize from 'rehype-sanitize'
import { remarkNostrLinks, nostrSanitizeSchema } from '@/lib/markdown'
import { EmbeddedNote } from '@/components/Embedded/EmbeddedNote'
import { nip19 } from 'nostr-tools'
import { useMuteList } from '@/providers/MuteListProvider'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { isMentioningMutedUsers } from '@/lib/event'
import { isSpamMarkedPubkey } from '@/lib/spam-filter'
import { useSpamFilter } from '@/providers/SpamFilterProvider'

const ArticlePage = forwardRef(({ id, index }: { id?: string; index?: number }, ref) => {
  const { t } = useTranslation()
  const { markedPubkeys } = useSpamFilter()
  const { event, isFetching, isSlowLoading, refetch } = useFetchEvent(id)
  const [showMuted, setShowMuted] = useState(false)
  const { mutePubkeySet, getMutedWords } = useMuteList()
  const { profile } = useFetchProfile(event?.pubkey)
  const { hideContentMentioningMutedUsers } = useContentPolicy()
  const mutedWords = useMemo(() => getMutedWords(), [getMutedWords])

  const articleData = useMemo(() => {
    if (!event) return null

    const titleTag = event.tags.find((tag) => tag[0] === 'title')
    const summaryTag = event.tags.find((tag) => tag[0] === 'summary')
    const imageTag = event.tags.find((tag) => tag[0] === 'image')
    const publishedAtTag = event.tags.find((tag) => tag[0] === 'published_at')

    return {
      title: titleTag?.[1] || 'Untitled',
      summary: summaryTag?.[1] || '',
      image: imageTag?.[1],
      publishedAt: publishedAtTag?.[1] ? parseInt(publishedAtTag[1]) : event.created_at,
      content: event.content
    }
  }, [event])

  // Check if the article should be hidden or shown as muted
  const muteStatus = useMemo(() => {
    if (!event) return { shouldHide: false, isMutedByPubkey: false }

    // Check if author is muted by pubkey
    const isMutedByPubkey = mutePubkeySet.has(event.pubkey)

    // Check if content mentions muted users
    const mentionsMuted =
      hideContentMentioningMutedUsers && isMentioningMutedUsers(event, mutePubkeySet)

    // Check for muted words in title, summary, content, and username
    let containsMutedWords = false
    if (mutedWords.length > 0 && articleData) {
      const titleLower = articleData.title.toLowerCase()
      const summaryLower = articleData.summary.toLowerCase()
      const contentLower = event.content.toLowerCase()
      const username = profile?.username?.toLowerCase() || ''

      containsMutedWords = mutedWords.some((word) => {
        const wordLower = word.toLowerCase()
        return (
          titleLower.includes(wordLower) ||
          summaryLower.includes(wordLower) ||
          contentLower.includes(wordLower) ||
          username.includes(wordLower)
        )
      })
    }

    const shouldHide = mentionsMuted || containsMutedWords

    return { shouldHide, isMutedByPubkey }
  }, [event, mutePubkeySet, mutedWords, profile, hideContentMentioningMutedUsers, articleData])

  if (!event && isFetching) {
    if (isSlowLoading) {
      return (
        <SecondaryPageLayout ref={ref} index={index}>
          <RelayFetchState mode="slow" relayCount={4} onRetry={refetch} />
        </SecondaryPageLayout>
      )
    }

    return (
      <SecondaryPageLayout ref={ref} index={index}>
        <div className="q-col" aria-busy="true">
          <Skeleton className="h-14 w-3/4" />
          <Skeleton className="mt-8 h-5 w-full" />
          <Skeleton className="mt-3 h-5 w-full" />
          <Skeleton className="mt-3 h-5 w-2/3" />
        </div>
      </SecondaryPageLayout>
    )
  }

  if (!event || !articleData) {
    return (
      <SecondaryPageLayout ref={ref} index={index}>
        <RelayFetchState mode="not-found" relayCount={4} onRetry={refetch} />
      </SecondaryPageLayout>
    )
  }

  if (isSpamMarkedPubkey(event.pubkey, markedPubkeys)) {
    return (
      <SecondaryPageLayout ref={ref} index={index}>
        <SpamMarkedNotice pubkey={event.pubkey} className="mt-8" />
      </SecondaryPageLayout>
    )
  }

  // Completely hide articles that mention muted users or contain muted words
  if (muteStatus.shouldHide) {
    return (
      <SecondaryPageLayout ref={ref} index={index}>
        <div className="q-end">{t('Article not found')}</div>
      </SecondaryPageLayout>
    )
  }

  // Show muted message for pubkey-muted articles (with option to view)
  if (muteStatus.isMutedByPubkey && !showMuted) {
    return (
      <SecondaryPageLayout ref={ref} index={index}>
        <div className="q-end">
          {t('You muted this author')}.{' '}
          <button type="button" className="q-word" onClick={() => setShowMuted(true)}>
            {t('Show anyway')}
          </button>
        </div>
      </SecondaryPageLayout>
    )
  }

  return (
    <SecondaryPageLayout ref={ref} index={index}>
      <article data-photos="">
        <header className="q-piece">
          <h1 className="select-text">{articleData.title}</h1>
          {articleData.summary && <p className="select-text">{articleData.summary}</p>}
          <div className="q-byline">
            <UserAvatar userId={event.pubkey} className="q-face q-colour size-9" />
            <Username userId={event.pubkey} className="qn-name" />
            <FormattedTimestamp timestamp={articleData.publishedAt} />
            <ArticleOptions event={event} />
          </div>
        </header>

        {articleData.image && (
          <ImageWithLightbox
            image={{ url: articleData.image, pubkey: event.pubkey }}
            className="w-full object-cover"
            classNames={{ wrapper: 'q-piece-photo' }}
          />
        )}

        <div className="q-prose">
          <ReactMarkdown
            remarkPlugins={[remarkGfm, remarkNostrLinks]}
            rehypePlugins={[rehypeRaw, [rehypeSanitize, nostrSanitizeSchema]]}
            components={{
              a: ({ node, href, children, ...props }) => {
                // Check if this is a Nostr note link
                if (href?.startsWith('#/note/')) {
                  const noteId = href.replace('#/note/', '')

                  // Check if it's a note1, nevent1, or naddr1 identifier
                  if (
                    noteId.startsWith('note1') ||
                    noteId.startsWith('nevent1') ||
                    noteId.startsWith('naddr1')
                  ) {
                    try {
                      // Decode to validate it's a proper note identifier
                      const decoded = nip19.decode(noteId)

                      if (
                        decoded.type === 'note' ||
                        decoded.type === 'nevent' ||
                        decoded.type === 'naddr'
                      ) {
                        // Render as embedded note
                        return (
                          <div className="my-6 not-prose">
                            <EmbeddedNote noteId={noteId} />
                          </div>
                        )
                      }
                    } catch (e) {
                      console.error('Failed to decode note identifier:', e)
                    }
                  }
                }

                // Regular link handling
                const isExternal = href?.startsWith('http')
                return (
                  <a
                    {...props}
                    href={href}
                    target={isExternal ? '_blank' : undefined}
                    rel={isExternal ? 'noopener noreferrer' : undefined}
                  >
                    {children}
                  </a>
                )
              },
              img: ({ src }) =>
                src ? (
                  <ImageWithLightbox
                    image={{ url: src, pubkey: event.pubkey }}
                    className="max-h-[80vh] w-auto max-w-full object-contain"
                  />
                ) : null
            }}
          >
            {withoutRepeatedTitle(articleData.content, articleData.title)}
          </ReactMarkdown>
        </div>

        <div className="mt-12">
          <NoteStats event={event} fetchIfNotExisting displayTopLikes />
          <NoteInteractions pageIndex={index} event={event} />
        </div>
      </article>
    </SecondaryPageLayout>
  )
})

ArticlePage.displayName = 'ArticlePage'

export default ArticlePage
