import { useSecondaryPage } from '@/PageManager'
import Note from '@/components/Note'
import { NoteCardLoadingSkeleton } from '@/components/NoteCard'
import MainNoteCard from '@/components/NoteCard/MainNoteCard'
import SpamMarkedNotice from '@/components/SpamMarkedNotice'
import UserAvatar from '@/components/UserAvatar'
import { Skeleton } from '@/components/ui/skeleton'
import RelayFetchState from '@/components/RelayFetchState'
import { ExtendedKind } from '@/constants'
import { useFetchEvent } from '@/hooks'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import { getParentBech32Id, getParentETag, getRootBech32Id } from '@/lib/event'
import { toNote, toNoteList } from '@/lib/link'
import { isSpamMarkedPubkey } from '@/lib/spam-filter'
import { tagNameEquals } from '@/lib/tag'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { Event } from 'nostr-tools'
import { forwardRef, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import NotFound from './NotFound'

const NotePage = forwardRef(({ id, index }: { id?: string; index?: number }, ref) => {
  const { t } = useTranslation()
  const { markedPubkeys } = useSpamFilter()
  const { event, isFetching, isSlowLoading, refetch } = useFetchEvent(id)
  const parentEventId = useMemo(() => getParentBech32Id(event), [event])
  const rootEventId = useMemo(() => getRootBech32Id(event), [event])
  const rootITag = useMemo(
    () => (event?.kind === ExtendedKind.COMMENT ? event.tags.find(tagNameEquals('I')) : undefined),
    [event]
  )
  const { isFetching: isFetchingRootEvent, event: rootEvent } = useFetchEvent(rootEventId)
  const { isFetching: isFetchingParentEvent, event: parentEvent } = useFetchEvent(parentEventId)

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
        <NoteCardLoadingSkeleton />
      </SecondaryPageLayout>
    )
  }
  if (!event) {
    return (
      <SecondaryPageLayout ref={ref} index={index}>
        <RelayFetchState mode="not-found" relayCount={4} onRetry={refetch} />
        <NotFound bech32Id={id} />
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

  return (
    <SecondaryPageLayout ref={ref} index={index}>
      <h1 className="sr-only">{t('Note')}</h1>
      <MainNoteCard
        key={event.id}
        event={event}
        originalNoteId={id}
        page
        pageIndex={index}
        filterMutedNotes={false}
        before={
          <>
            {rootITag && <ExternalRoot value={rootITag[1]} />}
            {rootEventId && rootEventId !== parentEventId && (
              <ParentNote
                isFetching={isFetchingRootEvent}
                event={rootEvent}
                eventBech32Id={rootEventId}
                gap={!isConsecutive(rootEvent, parentEvent)}
              />
            )}
            {parentEventId && (
              <ParentNote
                isFetching={isFetchingParentEvent}
                event={parentEvent}
                eventBech32Id={parentEventId}
              />
            )}
          </>
        }
      />
    </SecondaryPageLayout>
  )
})
NotePage.displayName = 'NotePage'
export default NotePage

function ExternalRoot({ value }: { value: string }) {
  const { push } = useSecondaryPage()

  return (
    <button
      type="button"
      className="qn-to mb-6 max-w-full truncate hover:text-foreground"
      onClick={() => push(toNoteList({ externalContentId: value }))}
    >
      {value}
    </button>
  )
}

/** The note being answered, above the answer and a little quieter than it. */
function ParentNote({
  event,
  eventBech32Id,
  isFetching,
  gap = false
}: {
  event?: Event
  eventBech32Id: string
  isFetching: boolean
  gap?: boolean
}) {
  const { t } = useTranslation()
  const { markedPubkeys } = useSpamFilter()
  const { push } = useSecondaryPage()

  if (isFetching) return <Skeleton className="mb-8 h-6 w-2/3" />
  if (!event || isSpamMarkedPubkey(event.pubkey, markedPubkeys)) {
    return (
      <button
        type="button"
        className="qn-to mb-8 hover:text-foreground"
        onClick={() => push(toNote(event ?? eventBech32Id))}
      >
        {event
          ? t('Replying to a note you marked as spam', {
              defaultValue: 'Replying to a note you marked as spam'
            })
          : t('Replying to a note that can’t be found', {
              defaultValue: 'Replying to a note that can’t be found'
            })}
      </button>
    )
  }

  return (
    <>
      <div
        className="qn-parent"
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('button, a')) return
          if (!window.getSelection()?.isCollapsed) return
          push(toNote(event))
        }}
      >
        <div className="qn-face">
          <UserAvatar userId={event.pubkey} className="q-face size-[--face]" />
        </div>
        <Note event={event} hideParentNotePreview clip />
      </div>
      {gap && (
        <p className="qn-to mb-8">
          {t('and later in that conversation', { defaultValue: 'and later in that conversation' })}
        </p>
      )}
    </>
  )
}

function isConsecutive(rootEvent?: Event, parentEvent?: Event) {
  const eTag = getParentETag(parentEvent)
  if (!eTag) return false

  return rootEvent?.id === eTag[1]
}
