import type { Event } from 'nostr-tools'

const WORDS = new Set([1, 20, 1111, 1244])
/** Whether somebody wrote this, as opposed to liking or reposting something. */
export const isWritten = (event: Event) => WORDS.has(event.kind)

export type TSpamOptions = {
  enabled: boolean
  currentPubkey?: string | null
  markedPubkeys?: ReadonlySet<string>
  safelistedPubkeys?: ReadonlySet<string>
  /** People you follow, or whom several of them follow. They are never judged. */
  isVouchedFor: (pubkey: string) => boolean
  /** What the model made of somebody. Undefined until they have been looked at. */
  isSpammer: (pubkey: string) => boolean | undefined
}

export type TSpamPartition = {
  visible: Event[]
  hidden: Event[]
  /** Held back for a moment, until their author has been looked at. */
  pending: Event[]
}

const normalize = (pubkey: string) => pubkey.trim().toLowerCase()

export function partitionSpam(events: readonly Event[], options: TSpamOptions): TSpamPartition {
  const { enabled, markedPubkeys, safelistedPubkeys, isVouchedFor, isSpammer } = options
  const me = options.currentPubkey ? normalize(options.currentPubkey) : undefined
  const result: TSpamPartition = { visible: [], hidden: [], pending: [] }
  for (const event of events) {
    const pubkey = normalize(event.pubkey)
    if (pubkey === me || safelistedPubkeys?.has(pubkey)) result.visible.push(event)
    // What you marked yourself always wins, also when the filter is off.
    else if (markedPubkeys?.has(pubkey)) result.hidden.push(event)
    else if (!enabled || isVouchedFor(pubkey)) result.visible.push(event)
    else {
      const isSpam = isSpammer(pubkey)
      if (isSpam) result.hidden.push(event)
      else if (isSpam === undefined && isWritten(event)) result.pending.push(event)
      else result.visible.push(event)
    }
  }
  return result
}

/**
 * The same words by one person about the same note count once a day. The one that stays is the
 * first in the list, or one that `isNeeded`, such as a reply that others answered.
 */
export function withoutRepeats(
  events: readonly Event[],
  isNeeded: (event: Event) => boolean = () => false
) {
  const said = new Set<string>()
  return events.filter((event) => {
    if (!isWritten(event) || !event.content.trim()) return true
    const about = event.tags.filter((tag) => tag[0] === 'e').map((tag) => tag[1])
    const words = event.content.toLowerCase().split(/\s+/).filter(Boolean).join(' ')
    const day = Math.floor(event.created_at / 86400)
    const key = [event.pubkey, day, words, ...about].join('\u001d')
    if (said.has(key)) return isNeeded(event)
    said.add(key)
    return true
  })
}

export function reconcileSpamRepliesExpanded(isExpanded: boolean, hiddenReplyCount: number) {
  return hiddenReplyCount > 0 && isExpanded
}

export function reconcileSpamRepliesExpansionScope(
  expandedScope: string | undefined,
  currentScope: string,
  hiddenReplyCount: number
) {
  return reconcileSpamRepliesExpanded(expandedScope === currentScope, hiddenReplyCount)
    ? currentScope
    : undefined
}
