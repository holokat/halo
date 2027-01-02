import { Skeleton } from '@/components/ui/skeleton'
import { useFetchEvent } from '@/hooks'
import { cn } from '@/lib/utils'
import { useMuteList } from '@/providers/MuteListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { kinds } from 'nostr-tools'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import ClientSelect from '../ClientSelect'
import MainNoteCard from '../NoteCard/MainNoteCard'
import MutedNote from '../Note/MutedNote'
import { EmbeddedLiveStream } from './EmbeddedLiveStream'

export function EmbeddedNote({ noteId, className }: { noteId: string; className?: string }) {
  const { t } = useTranslation()
  const { markedPubkeys } = useSpamFilter()
  const { pubkey } = useNostr()
  const { hasMutedWords } = useMuteList()
  const [showMuted, setShowMuted] = useState(false)
  const { event, isFetching } = useFetchEvent(noteId)

  if (isFetching) {
    return <EmbeddedNoteSkeleton className={className} />
  }

  if (!event) {
    return <EmbeddedNoteNotFound className={className} noteId={noteId} />
  }

  if (markedPubkeys.has(event.pubkey.trim().toLowerCase())) {
    return (
      <div className={cn('qq pointer-events-none text-muted-foreground', className)}>
        [{t('This user is marked as spam', { defaultValue: 'This user is marked as spam' })}]
      </div>
    )
  }

  if (!showMuted && event.pubkey !== pubkey && hasMutedWords(event)) {
    return (
      <div className={cn('qq', className)} onClick={(e) => e.stopPropagation()}>
        <MutedNote why={t('You muted this note')} show={() => setShowMuted(true)} />
      </div>
    )
  }

  if (event.kind === kinds.LiveEvent) {
    return <EmbeddedLiveStream className={className} event={event} noteId={noteId} />
  }

  return <MainNoteCard className={className} event={event} embedded originalNoteId={noteId} />
}

function EmbeddedNoteSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('qq', className)} onClick={(e) => e.stopPropagation()}>
      <Skeleton className="h-4 w-28" />
      <Skeleton className="mt-3 h-5 w-full" />
      <Skeleton className="mt-2 h-5 w-2/3" />
    </div>
  )
}

function EmbeddedNoteNotFound({ noteId, className }: { noteId: string; className?: string }) {
  const { t } = useTranslation()

  return (
    <div className={cn('qq', className)}>
      <p className="qn-to">
        {t('This note can’t be found', { defaultValue: 'This note can’t be found' })}
      </p>
      <ClientSelect className="mt-2" originalNoteId={noteId} />
    </div>
  )
}
