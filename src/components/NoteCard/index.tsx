import { Skeleton } from '@/components/ui/skeleton'
import { isMentioningMutedUsers } from '@/lib/event'
import { isEventExpired } from '@/lib/event-expiration'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useMuteList } from '@/providers/MuteListProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useFetchProfile } from '@/hooks'
import { Event, kinds } from 'nostr-tools'
import { memo, useMemo } from 'react'
import MainNoteCard from './MainNoteCard'
import RepostNoteCard from './RepostNoteCard'

// Memoised: showing ten more notes must not redraw the hundred already on the page.
const NoteCard = memo(function NoteCard({
  event,
  className,
  filterMutedNotes = true,
  filterMutedWords = filterMutedNotes,
  pinned = false,
  onTagsChange,
  bookmarkId
}: {
  event: Event
  className?: string
  filterMutedNotes?: boolean
  filterMutedWords?: boolean
  pinned?: boolean
  onTagsChange?: () => void
  bookmarkId?: string
}) {
  const { mutePubkeySet, hasMutedWords } = useMuteList()
  const { hideContentMentioningMutedUsers } = useContentPolicy()
  const { markedPubkeys } = useSpamFilter()
  const { profile } = useFetchProfile(event?.pubkey)

  const shouldHide = useMemo(() => {
    if (isEventExpired(event)) {
      return true
    }

    if (markedPubkeys.has(event.pubkey.trim().toLowerCase())) {
      return true
    }

    if (filterMutedNotes && mutePubkeySet.has(event.pubkey)) {
      return true
    }

    if (hideContentMentioningMutedUsers && isMentioningMutedUsers(event, mutePubkeySet)) {
      return true
    }

    // On the profile somebody opened, a word in that person's name must not empty the page.
    return (
      filterMutedWords && hasMutedWords(event, filterMutedNotes ? profile?.username : undefined)
    )
  }, [
    event,
    filterMutedNotes,
    mutePubkeySet,
    filterMutedWords,
    hasMutedWords,
    hideContentMentioningMutedUsers,
    profile,
    markedPubkeys
  ])

  if (shouldHide) return null

  if (event.kind === kinds.Repost) {
    return (
      <RepostNoteCard
        event={event}
        className={className}
        filterMutedNotes={filterMutedNotes}
        filterMutedWords={filterMutedWords}
        pinned={pinned}
        onTagsChange={onTagsChange}
        bookmarkId={bookmarkId}
      />
    )
  }
  return (
    <MainNoteCard
      event={event}
      className={className}
      pinned={pinned}
      onTagsChange={onTagsChange}
      bookmarkId={bookmarkId}
      filterMutedNotes={filterMutedNotes}
    />
  )
})

export default NoteCard

export function NoteCardLoadingSkeleton() {
  return (
    <div className="qn">
      <div className="qn-main">
        <Skeleton className="qn-face size-[--face] rounded-full" />
        <div className="grid gap-3 pt-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-2/3" />
        </div>
      </div>
    </div>
  )
}
