import { useSecondaryPage } from '@/PageManager'
import { ExtendedKind, SUPPORTED_KINDS } from '@/constants'
import { getNoteBech32Id, getParentBech32Id, isNsfwEvent } from '@/lib/event'
import { toNote } from '@/lib/link'
import { isSpamMarkedPubkey } from '@/lib/spam-filter'
import { cn } from '@/lib/utils'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useMuteList } from '@/providers/MuteListProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { Event, kinds } from 'nostr-tools'
import { ReactNode, useMemo, useState } from 'react'
import AudioPlayer from '../AudioPlayer'
import ClientTag from '../ClientTag'
import Content from '../Content'
import { FormattedTimestamp } from '../FormattedTimestamp'
import ParentNotePreview from '../ParentNotePreview'
import UserAvatar from '../UserAvatar'
import Username from '../Username'
import { EmbeddedLiveStream } from '../Embedded'
import LiveStreamPresenceBadge from '../LiveStreamPresenceBadge'
import CommunityDefinition from './CommunityDefinition'
import GroupMetadata from './GroupMetadata'
import IValue from './IValue'
import LiveEvent from './LiveEvent'
import LongFormArticlePreview from './LongFormArticlePreview'
import MutedNote from './MutedNote'
import NsfwNote from './NsfwNote'
import PictureNote from './PictureNote'
import Poll from './Poll'
import UnknownNote from './UnknownNote'
import VideoNote from './VideoNote'
import RelayReview from './RelayReview'
import MusicTrack from './MusicTrack'
import { lazyPart } from '@/lib/lazy-part'

// Articles bring a whole Markdown reader with them, which ordinary notes never need.
const LongFormArticle = lazyPart(() => import('./LongFormArticle'))

export default function Note({
  event,
  originalNoteId,
  size = 'normal',
  className,
  hideParentNotePreview = false,
  showFull = false,
  compactMedia = false,
  filterMutedNotes = true,
  hideClientTag = true,
  clip = false,
  aside,
  stroke
}: {
  event: Event
  originalNoteId?: string
  size?: 'normal' | 'small'
  className?: string
  hideParentNotePreview?: boolean
  showFull?: boolean
  compactMedia?: boolean
  filterMutedNotes?: boolean
  hideClientTag?: boolean
  clip?: boolean
  aside?: ReactNode
  stroke?: ReactNode
}) {
  const { push } = useSecondaryPage()
  const parentEventId = useMemo(
    () => (hideParentNotePreview ? undefined : getParentBech32Id(event)),
    [event, hideParentNotePreview]
  )
  const { defaultShowNsfw, alwaysHideMutedNotes } = useContentPolicy()
  const [showNsfw, setShowNsfw] = useState(false)
  const { mutePubkeySet } = useMuteList()
  const { markedPubkeys } = useSpamFilter()
  const [showMuted, setShowMuted] = useState(false)

  const isMutedByPubkey = mutePubkeySet.has(event.pubkey)

  if (isSpamMarkedPubkey(event.pubkey, markedPubkeys)) {
    return null
  }

  // If alwaysHideMutedNotes is enabled AND we're filtering mutes, completely hide pubkey-muted notes
  if (filterMutedNotes && alwaysHideMutedNotes && isMutedByPubkey) {
    return null
  }

  let content: React.ReactNode
  if (
    ![
      ...SUPPORTED_KINDS,
      kinds.CommunityDefinition,
      kinds.LiveEvent,
      ExtendedKind.GROUP_METADATA
    ].includes(event.kind)
  ) {
    content = <UnknownNote className="mt-2" event={event} />
  } else if (filterMutedNotes && isMutedByPubkey && !showMuted) {
    content = <MutedNote show={() => setShowMuted(true)} />
  } else if (!defaultShowNsfw && isNsfwEvent(event) && !showNsfw) {
    content = <NsfwNote show={() => setShowNsfw(true)} />
  } else if (event.kind === kinds.LongFormArticle) {
    content = showFull ? (
      <LongFormArticle className="mt-2" event={event} />
    ) : (
      <LongFormArticlePreview className="mt-2" event={event} />
    )
  } else if (event.kind === kinds.LiveEvent) {
    content =
      size === 'small' ? (
        <EmbeddedLiveStream
          className="mt-2"
          event={event}
          noteId={originalNoteId ?? getNoteBech32Id(event)}
        />
      ) : (
        <LiveEvent className="mt-2" event={event} />
      )
  } else if (event.kind === ExtendedKind.GROUP_METADATA) {
    content = <GroupMetadata className="mt-2" event={event} originalNoteId={originalNoteId} />
  } else if (event.kind === kinds.CommunityDefinition) {
    content = <CommunityDefinition className="mt-2" event={event} />
  } else if (event.kind === ExtendedKind.POLL) {
    content = (
      <>
        <Content event={event} compactMedia={compactMedia} stroke={stroke} />
        <Poll className="mt-2" event={event} />
      </>
    )
  } else if (event.kind === ExtendedKind.VOICE || event.kind === ExtendedKind.VOICE_COMMENT) {
    content = <AudioPlayer className="mt-2" src={event.content} />
  } else if (event.kind === ExtendedKind.PICTURE) {
    content = <PictureNote className="mt-2" event={event} compactMedia={compactMedia} />
  } else if (event.kind === ExtendedKind.VIDEO || event.kind === ExtendedKind.SHORT_VIDEO) {
    content = <VideoNote className="mt-2" event={event} compactMedia={compactMedia} />
  } else if (event.kind === ExtendedKind.RELAY_REVIEW) {
    content = <RelayReview className="mt-2" event={event} />
  } else if (event.kind === ExtendedKind.MUSIC_TRACK) {
    content = <MusicTrack className="mt-2" event={event} />
  } else {
    content = <Content event={event} compactMedia={compactMedia} clip={clip} stroke={stroke} />
  }

  // For music tracks when embedded (quoted), render only the player without header/metadata
  if (event.kind === ExtendedKind.MUSIC_TRACK && size === 'small') {
    return <div className={cn('min-w-0 max-w-full', className)}>{content}</div>
  }

  return (
    <div className={cn('min-w-0 max-w-full', className)}>
      <header className="qn-who">
        {size === 'small' && (
          <UserAvatar userId={event.pubkey} className="q-face q-colour size-6 self-center" />
        )}
        <Username
          userId={event.pubkey}
          className="qn-name"
          skeletonClassName="h-4"
          asHeading
          headingLevel={size === 'small' ? 4 : 3}
        />
        <FormattedTimestamp timestamp={event.created_at} className="shrink-0" short />
        <LiveStreamPresenceBadge pubkey={event.pubkey} />
        {aside}
        {!hideClientTag && <ClientTag event={event} />}
      </header>
      {parentEventId && (
        <ParentNotePreview
          eventId={parentEventId}
          onClick={(e) => {
            e.stopPropagation()
            push(toNote(parentEventId))
          }}
        />
      )}
      <IValue event={event} className="mt-1" />
      <div className="qn-body">{content}</div>
    </div>
  )
}
