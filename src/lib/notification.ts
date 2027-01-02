import { NostrEvent, kinds } from 'nostr-tools'
import { isMentioningMutedUsers } from './event'
import { tagNameEquals } from './tag'
import { TProfile } from '@/types'

export function notificationFilter(
  event: NostrEvent,
  {
    pubkey,
    mutePubkeySet,
    hideContentMentioningMutedUsers,
    hideNotificationsFromMutedUsers,
    hideUntrustedNotifications,
    isUserTrusted,
    hasMutedWords,
    getProfile
  }: {
    pubkey?: string | null
    mutePubkeySet: Set<string>
    hideContentMentioningMutedUsers?: boolean
    hideNotificationsFromMutedUsers?: boolean
    hideUntrustedNotifications?: boolean
    isUserTrusted: (pubkey: string) => boolean
    hasMutedWords: (event: NostrEvent, ...names: (string | undefined)[]) => boolean
    getProfile?: (pubkey: string) => TProfile | null | undefined
  }
): boolean {
  const senderPubkey = event.pubkey

  if (
    (hideNotificationsFromMutedUsers && mutePubkeySet.has(senderPubkey)) ||
    (hideContentMentioningMutedUsers && isMentioningMutedUsers(event, mutePubkeySet)) ||
    (hideUntrustedNotifications && !isUserTrusted(senderPubkey))
  ) {
    return false
  }

  if (hasMutedWords(event, getProfile?.(senderPubkey)?.username)) {
    return false
  }

  if (pubkey && event.kind === kinds.Reaction) {
    const targetPubkey = event.tags.findLast(tagNameEquals('p'))?.[1]
    if (targetPubkey !== pubkey) return false
  }

  return true
}
