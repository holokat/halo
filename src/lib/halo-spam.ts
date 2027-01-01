import type { Event } from 'nostr-tools'
import { Signal, haloSpamFeatures, type SpamInput } from './halo-spam-features'
import model from './halo-spam-model.json'
import { matchesSpamCampaign } from './spam-campaigns'

type Tree = [
  nodes: [feature: number, threshold: number, left: number, right: number][],
  leaves: number[]
]
const trees = model.trees as Tree[]
const anchors = new Set(model.anchors)
const recurring = new Set(model.recurring)
const decisions = new WeakMap<Event, ReturnType<typeof classify>>()
const kinds = new Set([1, 1111, 1244, 20])

// The training matrix uses float32. Match its rounding before comparing a split.
export function scoreHaloSpam(features: Map<number, number>) {
  let margin = 0
  for (const [nodes, leaves] of trees) {
    let i = 0
    while (i >= 0) {
      const [key, threshold, left, right] = nodes[i]
      i = Math.fround(features.get(key) ?? 0) <= threshold ? left : right
    }
    margin += leaves[-i - 1]
  }
  return 1 / (1 + Math.exp(-margin))
}

function classify(event: SpamInput): 'hide' | 'review' | 'template' | 'show' {
  const f = haloSpamFeatures(event)
  const score = scoreHaloSpam(f)
  let matches = 0
  for (const key of f.keys()) if (anchors.has(key)) matches++
  const link = f.has(Signal.link)
  const offer = f.has(Signal.offer) || f.has(Signal.offerTag)
  const trading = f.has(Signal.trading)
  const direct = f.has(Signal.action) || f.has(Signal.contact)
  const lure =
    offer ||
    [
      Signal.profit,
      Signal.gambling,
      Signal.adult,
      Signal.sales,
      Signal.recovery,
      Signal.reward
    ].some((key) => f.has(key))
  const raw = event.content.slice(0, 4096)
  // Protect people quoting a scam. Some recurring token ads market a "drainer firewall".
  const repeatedAd = matches >= 12 && trading && (f.get(Signal.urls) ?? 0) >= 3
  if (
    f.has(Signal.warning) &&
    (!repeatedAd || /\b(?:beware|scams?|phishing|spam|do not|never|warning)\b/iu.test(raw))
  )
    return 'show'

  // Obfuscated airdrops target a specific account or mix lookalikes into many words.
  if (link && f.has(Signal.mixed)) {
    const targeted = /\bnpub1[a-z0-9]{55,}/iu.test(raw)
    const substitutions =
      raw.match(
        /[a-z][\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Cherokee}]|[\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Cherokee}][a-z]/giu
      )?.length ?? 0
    if ((offer && targeted) || ((offer || f.has(Signal.crypto)) && substitutions >= 4))
      return 'hide'
  }
  // Link-heavy news digests often contain words that also occur in promotions.
  // Require a direct solicitation, a distinctive campaign or a specific offer.
  // Use the first destination only as corroboration, after the warning check.
  if (link && matches > 0 && score >= 0.88) {
    const host = raw.match(/https?:\/\/([a-z0-9.-]+)(?=[/?#\s]|$)/iu)?.[1].toLowerCase()
    if (host && recurring.has(host)) return 'hide'
  }
  const commercial = f.has(Signal.casinoReview) || f.has(Signal.paidOutreach)
  if (link && commercial && (score >= 0.65 || matches >= 4)) return 'hide'
  if (link && matches >= 14 && score >= 0.4) return 'hide'
  const pitch =
    (link && (offer || trading || (direct && lure) || matches >= 4)) ||
    (f.has(Signal.contact) && lure && (f.get(Signal.count) ?? 0) >= 3)
  if (score >= model.threshold && pitch) return 'hide'
  if (link && offer && direct && f.has(Signal.crypto) && score >= 0.8) return 'hide'
  // Several rare terms from a repeated campaign provide stronger evidence together.
  if (score >= 0.88 && matches >= (link || raw.length <= 240 ? 5 : 9)) return 'hide'
  // A known pitch in a short reply does not need a second sender.
  if (matchesSpamCampaign(raw)) return 'hide'
  if (
    f.has(Signal.bareReply) &&
    event.content.length >= 24 &&
    event.content.length <= 100 &&
    score >= 0.85
  )
    return 'template'
  if (pitch && score >= 0.8) return 'review'
  return 'show'
}

export function canClassifySpam(event: Event) {
  return kinds.has(event.kind)
}

export function haloSpamDecision(event: Event) {
  if (!canClassifySpam(event) || !event.content) return 'show'
  let result: ReturnType<typeof classify> | undefined = decisions.get(event)
  if (!result) {
    result = classify(event)
    decisions.set(event, result)
  }
  return result
}

// Short pleasantries need corroboration. Only group bare replies to the same parent
// when multiple different keys use the same high-scoring text or several such templates.
export function coordinatedReplies(events: readonly Event[]) {
  const groups = new Map<
    string,
    { authors: Set<string>; bodies: Map<string, Set<string>>; replies: Event[] }
  >()
  for (const event of events) {
    if (
      event.tags.length !== 1 ||
      event.tags[0][0] !== 'e' ||
      haloSpamDecision(event) !== 'template'
    )
      continue
    const parent = event.tags[0][1]
    if (!parent) continue
    const group = groups.get(parent) ?? {
      authors: new Set<string>(),
      bodies: new Map<string, Set<string>>(),
      replies: [] as Event[]
    }
    group.authors.add(event.pubkey)
    const authors = group.bodies.get(event.content) ?? new Set<string>()
    authors.add(event.pubkey)
    group.bodies.set(event.content, authors)
    group.replies.push(event)
    groups.set(parent, group)
  }
  const hidden = new Set<Event>()
  for (const group of groups.values()) {
    if (group.authors.size < 3) continue
    const repeated = [...group.bodies.values()].filter((a) => a.size >= 2).length
    for (const e of group.replies) {
      if ((group.bodies.get(e.content)?.size ?? 0) >= 3 || repeated >= 2) hidden.add(e)
    }
  }
  return hidden
}

export type FeedSpamOptions = {
  enabled: boolean
  isFollowed?: (pubkey: string) => boolean
  currentPubkey?: string | null
  safelistedPubkeys: ReadonlySet<string>
  markedPubkeys: ReadonlySet<string>
}

export function hideFeedSpam(event: Event, options: FeedSpamOptions) {
  const pubkey = event.pubkey.trim().toLowerCase()
  if (pubkey === options.currentPubkey?.toLowerCase() || options.safelistedPubkeys.has(pubkey))
    return false
  if (options.markedPubkeys.has(pubkey)) return true
  // A feed hides without a trace, so people somebody chose to follow are never judged there.
  if (!options.enabled || options.isFollowed?.(pubkey)) return false
  return haloSpamDecision(event) === 'hide'
}
