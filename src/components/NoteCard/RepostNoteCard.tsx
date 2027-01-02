import { isMentioningMutedUsers } from '@/lib/event'
import { isEventExpired } from '@/lib/event-expiration'
import { tagNameEquals } from '@/lib/tag'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useMuteList } from '@/providers/MuteListProvider'
import { useFetchProfile } from '@/hooks'
import { useFeedSpamFilter } from '@/hooks/useFeedSpamFilter'
import { cn } from '@/lib/utils'
import client from '@/services/client.service'
import { Event, kinds, nip19, verifyEvent } from 'nostr-tools'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import MainNoteCard from './MainNoteCard'
import RepostDescription from './RepostDescription'

export default function RepostNoteCard({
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
  const { t } = useTranslation()
  const { mutePubkeySet, hasMutedWords } = useMuteList()
  const { hideContentMentioningMutedUsers, alwaysHideMutedNotes } = useContentPolicy()
  const hideSpam = useFeedSpamFilter({ checkContent: filterMutedNotes })
  const [targetEvent, setTargetEvent] = useState<Event | null>(null)
  const { profile } = useFetchProfile(targetEvent?.pubkey)
  const isMutedByPubkey = useMemo(() => {
    return targetEvent && filterMutedNotes && mutePubkeySet.has(targetEvent.pubkey)
  }, [targetEvent, filterMutedNotes, mutePubkeySet])
  const shouldHide = useMemo(() => {
    if (!targetEvent) return true
    if (isEventExpired(targetEvent)) return true
    if (hideSpam(targetEvent)) return true
    // Hide pubkey-muted content only if alwaysHideMutedNotes is disabled
    if (isMutedByPubkey && !alwaysHideMutedNotes) {
      return true
    }
    if (hideContentMentioningMutedUsers && isMentioningMutedUsers(targetEvent, mutePubkeySet)) {
      return true
    }
    // Many reshares only point to the note, so its words can't be checked any earlier.
    return (
      filterMutedWords &&
      hasMutedWords(targetEvent, filterMutedNotes ? profile?.username : undefined)
    )
  }, [
    targetEvent,
    isMutedByPubkey,
    alwaysHideMutedNotes,
    hideContentMentioningMutedUsers,
    mutePubkeySet,
    hideSpam,
    filterMutedNotes,
    filterMutedWords,
    hasMutedWords,
    profile
  ])
  useEffect(() => {
    const fetch = async () => {
      try {
        const eventFromContent = event.content ? (JSON.parse(event.content) as Event) : null
        if (eventFromContent && verifyEvent(eventFromContent)) {
          if (eventFromContent.kind === kinds.Repost) {
            return
          }
          if (isEventExpired(eventFromContent)) {
            return
          }
          client.addEventToCache(eventFromContent)
          const targetSeenOn = client.getSeenEventRelays(eventFromContent.id)
          if (targetSeenOn.length === 0) {
            const seenOn = client.getSeenEventRelays(event.id)
            seenOn.forEach((relay) => {
              client.trackEventSeenOn(eventFromContent.id, relay)
            })
          }
          setTargetEvent(eventFromContent)
          return
        }

        const [, id, relay, , pubkey] = event.tags.find(tagNameEquals('e')) ?? []
        if (!id) {
          return
        }
        const targetEventId = nip19.neventEncode({
          id,
          relays: relay ? [relay] : [],
          author: pubkey
        })
        const targetEvent = await client.fetchEvent(targetEventId)
        if (targetEvent) {
          setTargetEvent(targetEvent)
        }
      } catch {
        // ignore
      }
    }
    fetch()
  }, [event])

  if (!targetEvent || shouldHide) return null

  // If alwaysHideMutedNotes is enabled and the note is muted by pubkey, show a message in the repost
  if (alwaysHideMutedNotes && isMutedByPubkey) {
    return (
      <div className={cn('qn', className)}>
        <div className="qn-main">
          <div className="qn-who">
            <RepostDescription reposter={event.pubkey} />
          </div>
          <p className="qn-to">{t('You muted this note')}</p>
        </div>
      </div>
    )
  }

  return (
    <MainNoteCard
      className={className}
      reposter={event.pubkey}
      event={targetEvent}
      pinned={pinned}
      onTagsChange={onTagsChange}
      bookmarkId={bookmarkId}
      filterMutedNotes={filterMutedNotes}
    />
  )
}
