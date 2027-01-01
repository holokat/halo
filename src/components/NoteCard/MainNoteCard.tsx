import { hasMedia } from '@/lib/event'
import { useSwipeNote } from '@/hooks/useSwipeNote'
import { toNote } from '@/lib/link'
import { cn } from '@/lib/utils'
import { useSecondaryPage } from '@/PageManager'
import { useLowBandwidthMode } from '@/providers/LowBandwidthModeProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useReplyActions } from '@/providers/ReplyProvider'
import replyPreview from '@/services/reply-preview.service'
import { Event } from 'nostr-tools'
import { ReactNode, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Margin from '../Margin'
import Note from '../Note'
import NoteStats from '../NoteStats'
import UserAvatar from '../UserAvatar'
import LikeStroke from './LikeStroke'
import PinnedButton from './PinnedButton'
import RepostDescription from './RepostDescription'

export default function MainNoteCard({
  event,
  className,
  reposter,
  embedded,
  originalNoteId,
  pinned = false,
  page = false,
  pageIndex,
  before,
  onTagsChange,
  bookmarkId,
  filterMutedNotes = true
}: {
  event: Event
  className?: string
  reposter?: string
  embedded?: boolean
  originalNoteId?: string
  pinned?: boolean
  /** The note on its own page: everything open. */
  page?: boolean
  pageIndex?: number
  before?: ReactNode
  onTagsChange?: () => void
  bookmarkId?: string
  filterMutedNotes?: boolean
}) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()

  if (embedded) {
    return (
      <article
        className={cn('qq', className)}
        aria-label={t('Note')}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button, a')) return
          if (!window.getSelection()?.isCollapsed) return
          e.stopPropagation()
          push(toNote(originalNoteId ?? event))
        }}
      >
        <Note
          size="small"
          event={event}
          originalNoteId={originalNoteId}
          filterMutedNotes={filterMutedNotes}
          clip
        />
      </article>
    )
  }

  return (
    <NoteOnPage
      event={event}
      className={className}
      reposter={reposter}
      originalNoteId={originalNoteId}
      pinned={pinned}
      page={page}
      pageIndex={pageIndex}
      before={before}
      onTagsChange={onTagsChange}
      bookmarkId={bookmarkId}
      filterMutedNotes={filterMutedNotes}
    />
  )
}

function NoteOnPage({
  event,
  className,
  reposter,
  originalNoteId,
  pinned,
  page,
  pageIndex,
  before,
  onTagsChange,
  bookmarkId,
  filterMutedNotes
}: {
  event: Event
  className?: string
  reposter?: string
  originalNoteId?: string
  pinned: boolean
  page: boolean
  pageIndex?: number
  before?: ReactNode
  onTagsChange?: () => void
  bookmarkId?: string
  filterMutedNotes: boolean
}) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { pubkey, checkLogin } = useNostr()
  const { addReplies } = useReplyActions()
  const { lowBandwidthMode } = useLowBandwidthMode()
  const ref = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(page)
  const [writing, setWriting] = useState(false)
  const [quote, setQuote] = useState<string>()

  // Ask for the conversation shortly before the note is reached.
  useEffect(() => {
    if (page || lowBandwidthMode || !ref.current) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        replyPreview.want(event.id, addReplies)
      },
      { rootMargin: '500px' }
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [event.id, page, lowBandwidthMode, addReplies])

  // Words selected in the note can be answered on their own.
  useEffect(() => {
    const element = ref.current
    const handleQuote = (e: globalThis.Event) => {
      void checkLogin(() => {
        setQuote((e as CustomEvent<string>).detail)
        setWriting(true)
      })
    }
    element?.addEventListener('halo:quote', handleQuote)
    return () => element?.removeEventListener('halo:quote', handleQuote)
  }, [checkLogin])

  // Beside a longer conversation a note stays in view: by its top, or by its end if it is taller
  // than the window, so its last lines and actions can always be reached.
  const main = useRef<HTMLDivElement>(null)
  const { isSmallScreen } = useScreenSize()
  useEffect(() => {
    const element = main.current
    if (!element || !(open || writing)) return
    const place = () => {
      element.style.top = `${Math.min(40, window.innerHeight - element.offsetHeight - 40)}px`
    }
    const observer = new ResizeObserver(place)
    observer.observe(element)
    window.addEventListener('resize', place)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      element.style.top = ''
    }
  }, [open, writing])

  const write = (next: boolean) => {
    setWriting(next)
    if (!next) setQuote(undefined)
  }
  const swipe = useSwipeNote(main, isSmallScreen && !page, () => void checkLogin(() => write(true)))

  return (
    <article
      ref={ref}
      className={cn('qn', className)}
      data-at={event.created_at}
      data-note={event.id}
      data-page-note={page || undefined}
      data-open={open || writing}
      aria-label={t('Note')}
      onClick={(e) => {
        if (page) return
        // Buttons, links and selected words all mean something else than "open this note".
        if ((e.target as HTMLElement).closest('button, a, form, input, video, audio')) return
        if (!window.getSelection()?.isCollapsed) return
        e.stopPropagation()
        push(toNote(originalNoteId ?? event))
      }}
    >
      {swipe}
      <div className="qn-main" ref={main}>
        {before}
        <div className="relative">
          <div className="qn-face">
            <UserAvatar userId={event.pubkey} className="q-face size-[--face]" />
          </div>
          <Note
            event={event}
            originalNoteId={originalNoteId}
            filterMutedNotes={filterMutedNotes}
            hideParentNotePreview={page}
            showFull={page}
            hideClientTag={!page}
            clip={!page}
            stroke={<LikeStroke id={event.id} />}
            aside={
              <>
                {pinned && <PinnedButton event={event} />}
                <RepostDescription reposter={reposter} />
              </>
            }
          />
          <NoteStats
            event={event}
            always={page}
            displayTopLikes={page}
            onTagsChange={onTagsChange}
            bookmarkId={bookmarkId}
            fetchIfNotExisting
            repliesOpen={page ? undefined : open}
            onReply={(hasReplies) => {
              if (!page && (open || writing)) {
                setOpen(false)
                write(false)
                return
              }
              // Without an account the replies can still be read.
              if (!page && hasReplies) {
                setOpen(true)
                if (!pubkey) return
              }
              void checkLogin(() => write(true))
            }}
          />
        </div>
      </div>
      <Margin
        event={event}
        page={page}
        pageIndex={pageIndex}
        open={open}
        setOpen={setOpen}
        writing={writing}
        setWriting={write}
        quote={quote}
        roomFor={hasMedia(event) ? 2 : 1}
      />
    </article>
  )
}
