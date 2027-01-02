import { Event } from 'nostr-tools'
import { useMemo } from 'react'
import {
  buildPinnedEventHexIdSet,
  filterVisibleNoteEvents,
  TNoteListVisibilityOptions
} from './visibility'

type TUseVisibleNoteEventsParams = Omit<TNoteListVisibilityOptions, 'pinnedEventHexIdSet'> & {
  hideSpam: (event: Event) => boolean
  events: Event[]
  ignoreHashtagLimit: boolean
  mediaOnly: boolean
  newEvents: Event[]
  pinnedEventIds: string[]
}

export function useVisibleNoteEvents({
  events,
  hideSpam,
  ignoreHashtagLimit,
  mediaOnly,
  newEvents,
  pinnedEventIds,
  ...visibilityOptions
}: TUseVisibleNoteEventsParams) {
  const pinnedEventHexIdSet = useMemo(
    () => buildPinnedEventHexIdSet(pinnedEventIds),
    [pinnedEventIds.join(',')]
  )

  const baseVisibilityOptions = useMemo(
    () => ({
      ...visibilityOptions,
      mediaOnly,
      pinnedEventHexIdSet
    }),
    [
      mediaOnly,
      pinnedEventHexIdSet,
      visibilityOptions.additionalFilter,
      visibilityOptions.filterMutedNotes,
      visibilityOptions.filterMutedWords,
      visibilityOptions.hasMutedWords,
      visibilityOptions.hideContentMentioningMutedUsers,
      visibilityOptions.hideReplies,
      visibilityOptions.hideUntrustedNotes,
      visibilityOptions.isEventDeleted,
      visibilityOptions.isUserTrusted,
      visibilityOptions.maxHashtags,
      visibilityOptions.maxMentions,
      visibilityOptions.mutePubkeySet,
      visibilityOptions.spamMarkedPubkeySet
    ]
  )

  const cacheableEvents = useMemo(
    () => filterVisibleNoteEvents(events, baseVisibilityOptions),
    [baseVisibilityOptions, events]
  )

  const visibleEvents = useMemo(
    () => cacheableEvents.filter((event) => !hideSpam(event)),
    [cacheableEvents, hideSpam]
  )

  const visibleEventsIgnoringMediaOnly = useMemo(
    () =>
      !visibleEvents.length &&
      mediaOnly &&
      filterVisibleNoteEvents(events, baseVisibilityOptions, { ignoreMediaOnly: true }).some(
        (event) => !hideSpam(event)
      ),
    [baseVisibilityOptions, events, hideSpam, visibleEvents, mediaOnly]
  )

  const visibleEventsIgnoringHashtagLimit = useMemo(
    () =>
      !visibleEvents.length &&
      !ignoreHashtagLimit &&
      filterVisibleNoteEvents(events, baseVisibilityOptions, { ignoreHashtagLimit: true }).some(
        (event) => !hideSpam(event)
      ),
    [baseVisibilityOptions, events, hideSpam, visibleEvents, ignoreHashtagLimit]
  )

  const filteredNewEvents = useMemo(
    () =>
      filterVisibleNoteEvents(newEvents, baseVisibilityOptions).filter((event) => !hideSpam(event)),
    [baseVisibilityOptions, newEvents, hideSpam]
  )

  return {
    cacheableEvents,
    filteredNewEvents,
    hashtagLimitFilteredOutAll: visibleEventsIgnoringHashtagLimit,
    mediaOnlyFilteredOutAll: visibleEventsIgnoringMediaOnly,
    visibleEvents
  }
}
