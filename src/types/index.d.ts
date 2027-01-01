import type { JSONContent } from '@tiptap/react'
import { Event, Filter, VerifiedEvent } from 'nostr-tools'
import {
  DISTRACTION_FREE_MODE,
  MEDIA_AUTO_LOAD_POLICY,
  NOTIFICATION_LIST_STYLE,
  POLL_TYPE
} from '../constants'

export type TSubRequestFilter = Omit<Filter, 'since' | 'until'> & { limit: number }

export type TFeedSubRequest = {
  urls: string[]
  filter: Omit<Filter, 'since' | 'until'>
}

/**
 * @deprecated Legacy gallery image format stored in kind 0 metadata.
 * Use TGalleryImageEvent for new NIP-94 based galleries.
 */
export type TGalleryImage = {
  url: string
  description?: string
  link?: string
}

/** Kind 1063 (NIP-94) gallery image event representation */
export type TGalleryImageEvent = {
  id: string
  pubkey: string
  created_at: number
  url: string
  description?: string
  link?: string
  mimeType?: string
  hash?: string
  size?: number
  dimensions?: string
  alt?: string
  blurhash?: string
  thumb?: string
}

/** Kind 30001 gallery list */
export type TGalleryList = {
  id: string
  pubkey: string
  created_at: number
  dTag: string
  title?: string
  imageEventIds: string[]
}

export type TProfile = {
  username: string
  pubkey: string
  npub: string
  original_username?: string
  banner?: string
  avatar?: string
  about?: string
  website?: string
  /** Where wallets send money, as name@domain (lud16). */
  lightning?: string
  created_at?: number
  gallery?: TGalleryImage[]
  joined_through?: string
  joined_at?: number
}
export type TMailboxRelayScope = 'read' | 'write' | 'both'
export type TMailboxRelay = {
  url: string
  scope: TMailboxRelayScope
}
export type TRelayList = {
  write: string[]
  read: string[]
  originalRelays: TMailboxRelay[]
}

export type TRelayInfo = {
  url: string
  shortUrl: string
  name?: string
  description?: string
  icon?: string
  pubkey?: string
  contact?: string
  supported_nips?: number[]
  software?: string
  version?: string
  tags?: string[]
  payments_url?: string
  limitation?: {
    auth_required?: boolean
    payment_required?: boolean
  }
}

export type TRelayDiscovery = {
  url: string
  supportedNips: number[]
  requirementFlags: string[]
  relayTypes: string[]
  acceptedKinds: number[]
  rejectedKinds: number[]
  rttOpen?: number
  rttRead?: number
  rttWrite?: number
  created_at: number
}

export type TWebMetadata = {
  title?: string | null
  description?: string | null
  image?: string | null
}

export type TRelaySet = {
  id: string
  aTag: string[]
  name: string
  relayUrls: string[]
}

export type TConfig = {
  relayGroups: TRelaySet[]
  theme: TThemeSetting
}

export type TThemeSetting = 'light' | 'dark' | 'system'
export type TTheme = 'light' | 'dark'

export type TPageTheme = 'default' | 'pure-black' | 'white'

export type TColorPalette = 'default' | 'slate' | 'gray' | 'zinc' | 'neutral' | 'stone'

export type TPrimaryColor =
  | 'PENCIL'
  | 'RED'
  | 'ORANGE'
  | 'AMBER'
  | 'YELLOW'
  | 'LIME'
  | 'GREEN'
  | 'EMERALD'
  | 'TEAL'
  | 'CYAN'
  | 'SKY'
  | 'BLUE'
  | 'INDIGO'
  | 'VIOLET'
  | 'PURPLE'
  | 'FUCHSIA'
  | 'PINK'
  | 'ROSE'

export type TPostButtonStyle = 'filled' | 'outlined'

export type TLogoStyle = 'image' | 'text' | 'emoji'

export type TLayoutMode = 'boxed' | 'full-width' | 'island'

export type TDeckViewMode = 'standard' | 'multi-column'

export type TMediaStyle = 'default' | 'full-width'

export type TPinnedColumnType =
  | 'explore'
  | 'notifications'
  | 'profile'
  | 'search'
  | 'relay'
  | 'relays'
  | 'custom'
  | 'bookmarks'
  | 'reads'
  | 'lists'
  | 'list'
  | 'livestreams'

export type TPinnedColumn = {
  id: string
  type: TPinnedColumnType
  props?: any
}

export type TDraftEvent = Pick<Event, 'content' | 'created_at' | 'kind' | 'tags'>

export type TNip07 = {
  getPublicKey: () => Promise<string>
  /** hal tells Halo what somebody called the identity they use here. It never asks anything. */
  peekIdentity?: () => Promise<{ pubkey: string; name: string } | null>
  signEvent: (draftEvent: TDraftEvent) => Promise<VerifiedEvent>
  nip04?: {
    encrypt?: (pubkey: string, plainText: string) => Promise<string>
    decrypt?: (pubkey: string, cipherText: string) => Promise<string>
  }
  nip44?: {
    encrypt?: (pubkey: string, plainText: string) => Promise<string>
    decrypt?: (pubkey: string, cipherText: string) => Promise<string>
  }
}

export interface ISigner {
  getPublicKey: () => Promise<string>
  signEvent: (draftEvent: TDraftEvent) => Promise<VerifiedEvent>
  supportsNip44: () => boolean
  nip04Encrypt: (pubkey: string, plainText: string) => Promise<string>
  nip04Decrypt: (pubkey: string, cipherText: string) => Promise<string>
  nip44Encrypt: (pubkey: string, plainText: string) => Promise<string>
  nip44Decrypt: (pubkey: string, cipherText: string) => Promise<string>
}

export type TSignerType = 'nsec' | 'nip-07' | 'bunker' | 'browser-nsec' | 'ncryptsec' | 'npub'

export type TAccount = {
  pubkey: string
  signerType: TSignerType
  ncryptsec?: string
  nsec?: string
  bunker?: string
  bunkerClientSecretKey?: string
  npub?: string
}

export type TAccountPointer = Pick<TAccount, 'pubkey' | 'signerType'>

export type TFeedType =
  | 'following'
  | 'trending'
  | 'news'
  | 'relays'
  | 'relay'
  | 'bookmarks'
  | 'custom'
  | 'one-per-person'
  | 'polls'
export type TFeedInfo = { feedType: TFeedType; id?: string }

export type TCustomFeed = {
  id: string
  name: string
  searchParams: TSearchParams
  hashtags?: string[]
}

export type TLocalPostDraft = {
  id: string
  content: JSONContent | string
  previewText: string
  images: { url: string; alt?: string }[]
  isNsfw: boolean
  isPoll: boolean
  pollCreateData: TPollCreateData
  addClientTag: boolean
  scheduledFor: number | null
  minPow: number
  createdAt: number
  updatedAt: number
}

export type TLanguage = 'en' | 'zh' | 'pl'

export type TImetaInfo = {
  url: string
  alt?: string
  blurHash?: string
  dim?: { width: number; height: number }
  mimeType?: string
  pubkey?: string
  gifLoop?: boolean
  /** A still picture to show before a video plays. */
  poster?: string
}

export type TPublishOptions = {
  specifiedRelayUrls?: string[]
  additionalRelayUrls?: string[]
  minPow?: number
  minSuccessCount?: number
}

export type TNoteListMode = 'posts' | 'postsAndReplies' | 'you' | 'reads' | 'media'

export type TNotificationType = 'all' | 'mentions' | 'reactions'

export type TPageRef = { scrollToTop: (behavior?: ScrollBehavior) => void }

export type TEmoji = {
  shortcode: string
  url: string
}

export type TNoteReaction = {
  id: string
  pubkey: string
  created_at: number
  emoji: TEmoji | string
  bonusCount: number
}

export type TMediaUploadServiceConfig =
  | {
      type: 'nip96'
      service: string
    }
  | {
      type: 'blossom'
    }

export type TStockQuote = {
  symbol: string
  price: number | null
  change: number | null
  changePercent: number | null
  open: number | null
  high: number | null
  low: number | null
  previousClose: number | null
  volume: number | null
  latestTradingDay: string | null
}

export type TPollType = (typeof POLL_TYPE)[keyof typeof POLL_TYPE]

export type TPollOption = {
  id: string
  label: string
  image?: string
}

export type TPollCreateData = {
  isMultipleChoice: boolean
  options: TPollOption[]
  relays: string[]
  endsAt?: number
}

export type TSearchType = 'profile' | 'profiles' | 'notes' | 'note' | 'hashtag' | 'relay'

export type TSearchParams = {
  type: TSearchType
  search: string
  input?: string
}

export type TNotificationStyle =
  (typeof NOTIFICATION_LIST_STYLE)[keyof typeof NOTIFICATION_LIST_STYLE]

export type TAwesomeRelayCollection = {
  id: string
  name: string
  description: string
  relays: string[]
}

export type TMediaAutoLoadPolicy =
  (typeof MEDIA_AUTO_LOAD_POLICY)[keyof typeof MEDIA_AUTO_LOAD_POLICY]

export type TDistractionFreeMode =
  (typeof DISTRACTION_FREE_MODE)[keyof typeof DISTRACTION_FREE_MODE]
