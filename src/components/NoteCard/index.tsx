import { Skeleton } from '@/components/ui/skeleton'
import { hasMutedHashtag, isMentioningMutedUsers } from '@/lib/event'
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
  pinned = false,
  onTagsChange,
  bookmarkId
}: {
  event: Event
  className?: string
  filterMutedNotes?: boolean
  pinned?: boolean
  onTagsChange?: () => void
  bookmarkId?: string
}) {
  const { mutePubkeySet, getMutedWords, getMutedTags } = useMuteList()
  const { hideContentMentioningMutedUsers } = useContentPolicy()
  const { markedPubkeys } = useSpamFilter()
  const mutedWords = useMemo(() => getMutedWords(), [getMutedWords])
  const mutedTags = useMemo(() => getMutedTags(), [getMutedTags])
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

    if (filterMutedNotes && mutedTags.length > 0 && hasMutedHashtag(event, mutedTags)) {
      return true
    }

    // Check for muted words in content and username
    if (filterMutedNotes && mutedWords.length > 0) {
      const content = event.content.toLowerCase()
      const username = profile?.username?.toLowerCase() || ''

      if (
        mutedWords.some((word) => {
          const lowerWord = word.toLowerCase()
          return content.includes(lowerWord) || username.includes(lowerWord)
        })
      ) {
        return true
      }
    }

    return false
  }, [
    event,
    filterMutedNotes,
    mutePubkeySet,
    mutedWords,
    hideContentMentioningMutedUsers,
    profile,
    mutedTags,
    markedPubkeys
  ])

  if (shouldHide) return null

  if (event.kind === kinds.Repost) {
    return (
      <RepostNoteCard
        event={event}
        className={className}
        filterMutedNotes={filterMutedNotes}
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
