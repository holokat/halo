import type { Event, Filter } from 'nostr-tools'

const HOUR = 3600
const MAX_AGE = 72 * HOUR
const MAX_PER_AUTHOR = 2
const MAX_PER_OPENING = 2
const OPENING_LENGTH = 16
const REACTION = 7
const REPOSTS = new Set([6, 16])

/**
 * Relays answer with their newest events first, so one question about a whole day would only bring
 * back the last hour. Asking about each part of the day separately covers all of it.
 */
export function engagementFilters(now: number, { parts = 6, hours = 24, limit = 100 } = {}) {
  const length = Math.floor((hours * HOUR) / parts)
  return Array.from(
    { length: parts },
    (_, i): Filter => ({
      kinds: [REACTION, 6],
      until: now - i * length,
      since: now - (i + 1) * length + 1,
      limit
    })
  )
}

/** How many different people liked or reposted each note. One account counts once. */
export function countPeople(events: readonly Event[]) {
  const people = new Map<string, Set<string>>()
  events.forEach((event) => {
    if (event.kind !== REACTION && !REPOSTS.has(event.kind)) return
    if (event.kind === REACTION && event.content.trim() === '-') return
    const noteId = event.tags.filter(([name]) => name === 'e').pop()?.[1]
    const author = event.tags.filter(([name]) => name === 'p').pop()?.[1]
    if (!noteId || !/^[0-9a-f]{64}$/.test(noteId) || author === event.pubkey) return
    const known = people.get(noteId)
    if (known) known.add(event.pubkey)
    else people.set(noteId, new Set([event.pubkey]))
  })
  return new Map([...people].map(([noteId, pubkeys]) => [noteId, pubkeys.size]))
}

export function mostPopular(people: ReadonlyMap<string, number>, limit: number) {
  return [...people]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([noteId]) => noteId)
}

const SCRIPTS: [RegExp, string[]][] = [
  [/[\p{Script=Hiragana}\p{Script=Katakana}]/gu, ['ja']],
  [/\p{Script=Han}/gu, ['zh', 'ja']],
  [/\p{Script=Hangul}/gu, ['ko']],
  [/\p{Script=Cyrillic}/gu, ['ru', 'uk', 'bg', 'sr', 'be', 'mk']],
  [/\p{Script=Arabic}/gu, ['ar', 'fa', 'ur']],
  [/\p{Script=Thai}/gu, ['th']],
  [/\p{Script=Devanagari}/gu, ['hi', 'mr', 'ne']],
  [/\p{Script=Hebrew}/gu, ['he']],
  [/\p{Script=Greek}/gu, ['el']]
]

const withoutLinks = (text: string) => text.replace(/(https?:\/\/|nostr:)\S+/gi, ' ')

/** Whether a note is mostly written in an alphabet that none of these languages use. */
export function isInOtherScript(text: string, languages: readonly string[]) {
  const plain = withoutLinks(text)
  const letters = plain.match(/\p{L}/gu)?.length ?? 0
  if (letters < 3) return false
  const known = new Set(languages.map((language) => language.toLowerCase().split('-')[0]))
  const unreadable = SCRIPTS.reduce(
    (sum, [script, users]) =>
      users.some((language) => known.has(language))
        ? sum
        : sum + (plain.match(script)?.length ?? 0),
    0
  )
  return unreadable / letters > 0.3
}

function isReply(event: Event) {
  return event.tags.some(([name, , , marker]) => name === 'e' && marker !== 'mention')
}

/** The same announcement posted again and again starts with the same words. */
function getOpening(text: string) {
  const letters = withoutLinks(text)
    .toLowerCase()
    .replace(/[^\p{L}]/gu, '')
  return letters.length >= OPENING_LENGTH ? letters.slice(0, OPENING_LENGTH) : undefined
}

/** Recent notes only, without replies, repeated announcements or one person filling the page. */
export function tidyTrending(events: readonly Event[], now: number) {
  const ids = new Set<string>()
  const byAuthor = new Map<string, number>()
  const byOpening = new Map<string, number>()
  const openingsByAuthor = new Set<string>()

  return events.filter((event) => {
    if (ids.has(event.id) || isReply(event)) return false
    if (event.created_at < now - MAX_AGE || event.created_at > now + HOUR) return false
    const fromAuthor = byAuthor.get(event.pubkey) ?? 0
    if (fromAuthor >= MAX_PER_AUTHOR) return false
    const opening = getOpening(event.content)
    const withOpening = opening ? (byOpening.get(opening) ?? 0) : 0
    if (withOpening >= MAX_PER_OPENING) return false
    if (opening && openingsByAuthor.has(event.pubkey + opening)) return false

    ids.add(event.id)
    byAuthor.set(event.pubkey, fromAuthor + 1)
    if (opening) {
      byOpening.set(opening, withOpening + 1)
      openingsByAuthor.add(event.pubkey + opening)
    }
    return true
  })
}

/** Most people first. Newer notes, and notes in an alphabet the reader knows, get a head start. */
export function rankTrending(
  events: readonly Event[],
  people: ReadonlyMap<string, number>,
  { now, languages }: { now: number; languages: readonly string[] }
) {
  const score = new Map(
    events.map((event) => {
      const hours = Math.max(0, now - event.created_at) / HOUR
      const readable = isInOtherScript(event.content, languages) ? 0.25 : 1
      return [event.id, ((people.get(event.id) ?? 0) * readable) / Math.sqrt(hours + 6)]
    })
  )
  const ranked = [...events].sort((a, b) => score.get(b.id)! - score.get(a.id)!)
  return tidyTrending(ranked, now)
}
