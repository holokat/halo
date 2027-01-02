import type { Event } from 'nostr-tools'

/**
 * What the stranger model sees of somebody: how they write and how they behave. There are no word lists here.
 * The same code prepares the accounts the model is trained on and the ones it judges.
 */
export type StrangerNote = Pick<Event, 'content' | 'tags' | 'created_at'>
export type StrangerProfile = { name?: string; about?: string; picture?: string; nip05?: string }

export const TEXT_BUCKETS = 1 << 16
const MAX_TEXT = 600

/** Names and addresses differ from copy to copy. Of a link only the site it is on is kept. */
export function plain(content: string) {
  return content
    .slice(0, 4000)
    .toLowerCase()
    .replace(/(?:web\+)?(?:nostr:)?n(?:pub|profile|event|ote|addr)1[a-z0-9]{20,}/g, ' @ ')
    .replace(
      /(?:https?:\/\/|www\.)([^/\s?#:]+)\S*/g,
      (_, host: string) => ` ~${host.split('.').slice(-2).join('.')} `
    )
    .replace(/\s+/g, ' ')
    .trim()
}

function hash(text: string, seed: number) {
  let h = seed
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  h ^= h >>> 15
  return (Math.imul(h, 0x2c1b3c6d) >>> 0) % TEXT_BUCKETS
}

/** Pieces of a note as numbers: runs of three and four letters, whole words and pairs of words. */
export function textPieces(content: string) {
  const text = ` ${plain(content).slice(0, MAX_TEXT).replace(/\d/g, '0')} `
  const pieces = new Set<number>()
  const letters = [...text]
  for (let i = 0; i + 3 <= letters.length; i++) {
    pieces.add(hash(letters[i] + letters[i + 1] + letters[i + 2], 0x811c9dc5))
    if (i + 4 <= letters.length)
      pieces.add(hash(letters[i] + letters[i + 1] + letters[i + 2] + letters[i + 3], 0x1b873593))
  }
  const words = text.split(' ').filter(Boolean)
  words.forEach((word, i) => {
    pieces.add(hash(word, 0x3c6ef372))
    if (i) pieces.add(hash(`${words[i - 1]} ${word}`, 0x5f356495))
  })
  return [...pieces]
}

const log = (value: number) => Math.log1p(Math.max(0, value))
const mean = (list: number[]) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0)
const share = <T>(list: readonly T[], test: (item: T) => boolean) =>
  list.length ? list.filter(test).length / list.length : 0
const at = (sorted: number[], place: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * place))] ?? 0

function topShare(items: string[]) {
  const counts = new Map<string, number>()
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1)
  return {
    top: items.length ? Math.max(...counts.values()) / items.length : 0,
    distinct: items.length ? counts.size / items.length : 0
  }
}

/** How much two notes have in common, from 0 to 1, by the three-letter runs in them. */
function runs(text: string) {
  const set = new Set<string>()
  for (let i = 0; i + 3 <= text.length; i++) set.add(text.slice(i, i + 3))
  return set
}
function likeness(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0
  const [small, large] = a.size < b.size ? [a, b] : [b, a]
  let both = 0
  for (const run of small) if (large.has(run)) both++
  return both / (a.size + b.size - both)
}

function shape(text: string) {
  const letters = [...text]
  const counts = new Map<string, number>()
  for (const letter of letters) counts.set(letter, (counts.get(letter) ?? 0) + 1)
  let entropy = 0
  for (const count of counts.values())
    entropy -= (count / letters.length) * Math.log2(count / letters.length)
  const size = Math.max(1, letters.length)
  return {
    entropy,
    digits: (text.match(/\d/g)?.length ?? 0) / size,
    symbols: (text.match(/[^\p{L}\p{N}\s@~]/gu)?.length ?? 0) / size,
    emoji: (text.match(/\p{Extended_Pictographic}/gu)?.length ?? 0) / size,
    longest: Math.max(0, ...text.split(' ').map((word) => word.length)),
    words: text.split(' ').filter(Boolean)
  }
}

export const STRANGER_FEATURES = [
  'notes',
  'span',
  'gap',
  'shortGap',
  'gapSpread',
  'hours',
  'copies',
  'longCopies',
  'topCopy',
  'likeness',
  'topLikeness',
  'vocabulary',
  'length',
  'lengthSpread',
  'short',
  'lines',
  'links',
  'hostVariety',
  'topHost',
  'replies',
  'alone',
  'tagged',
  'targetVariety',
  'topTarget',
  'mentions',
  'sameNote',
  'hashtags',
  'emoji',
  'capitals',
  'digits',
  'symbols',
  'longest',
  'entropy',
  'name',
  'picture',
  'about',
  'address',
  'aboutText',
  'ownSite',
  'vouches',
  'text',
  'textTop',
  'textLow',
  'textSpread'
] as const

/** `textScores` is what the text layer made of each note, in the same order. `vouches`: how many people you follow follow them. */
export function strangerFeatures(
  source: readonly StrangerNote[],
  profile: StrangerProfile,
  vouches: number,
  textScores: readonly number[],
  aboutScore: number
): number[] {
  const order = source.map((_, i) => i).sort((a, b) => source[b].created_at - source[a].created_at)
  const notes = order.map((i) => source[i])
  const scores = order.map((i) => textScores[i])
  const texts = notes.map((note) => plain(note.content))
  const shapes = texts.map((text) => shape(text.slice(0, MAX_TEXT)))
  const times = notes.map((note) => note.created_at)
  const gaps = times
    .slice(1)
    .map((time, i) => times[i] - time)
    .sort((a, b) => a - b)

  const prints = texts.map((text) => text.replace(/[^\p{L}]+/gu, ''))
  const printShare = topShare(prints)
  const long = prints.filter((print) => print.length >= 12)
  const sets = texts.map((text) => runs(text.slice(0, 300).replace(/\d/g, '0')))
  const nearest = sets.map((set, i) =>
    Math.max(0, ...sets.map((other, j) => (i === j ? 0 : likeness(set, other))))
  )
  const words = shapes.flatMap((one) => one.words)
  const lengths = texts.map((text) => log(text.length))
  const length = mean(lengths)

  const hosts = notes.flatMap((note) =>
    [...note.content.slice(0, 4000).matchAll(/https?:\/\/([^/\s?#]+)/g)].map((match) =>
      match[1].toLowerCase()
    )
  )
  const people = notes.map((note) =>
    note.tags.filter((tag) => tag[0] === 'p' && tag[1]).map((tag) => tag[1])
  )
  const answers = notes.map(
    (note) =>
      note.tags.find((tag) => (tag[0] === 'e' || tag[0] === 'E') && tag[3] !== 'mention')?.[1]
  )
  const targets = topShare(people.flatMap((list) => list.slice(-1)))
  const name = (profile.name ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const raw = notes.map((note) => note.content.slice(0, MAX_TEXT))
  const sorted = [...scores].sort((a, b) => a - b)
  const text = mean(scores)

  return [
    notes.length,
    log((times[0] - times[times.length - 1]) / 3600),
    log(at(gaps, 0.5)),
    log(at(gaps, 0.1)),
    gaps.length > 2 ? Math.min(20, (at(gaps, 0.75) - at(gaps, 0.25)) / (at(gaps, 0.5) + 1)) : -1,
    new Set(times.map((time) => Math.floor(time / 3600) % 24)).size / notes.length,
    1 - printShare.distinct,
    long.length ? 1 - topShare(long).distinct : 0,
    notes.length > 1 ? printShare.top : 0,
    mean(nearest),
    Math.max(0, ...nearest),
    words.length ? new Set(words).size / words.length : 0,
    length,
    Math.sqrt(mean(lengths.map((one) => (one - length) ** 2))),
    share(texts, (one) => one.length < 20),
    mean(raw.map((one) => log(one.split('\n').length - 1))),
    share(notes, (note) => /https?:\/\//.test(note.content)),
    hosts.length ? topShare(hosts).distinct : -1,
    hosts.length ? topShare(hosts).top : -1,
    share(answers, Boolean),
    share(people, (list) => !list.length),
    log(mean(people.map((list) => list.length))),
    targets.distinct,
    notes.length > 1 ? targets.top : 0,
    notes.filter((_, i) => people[i].length && !answers[i]).length / notes.length,
    notes.length > 1 ? topShare(answers.filter((one): one is string => !!one)).top : 0,
    log(mean(notes.map((note) => note.tags.filter((tag) => tag[0] === 't').length))),
    mean(shapes.map((one) => one.emoji)),
    mean(
      raw.map(
        (one) =>
          (one.match(/\p{Lu}/gu)?.length ?? 0) / Math.max(1, one.match(/\p{L}/gu)?.length ?? 0)
      )
    ),
    mean(shapes.map((one) => one.digits)),
    mean(shapes.map((one) => one.symbols)),
    mean(shapes.map((one) => log(one.longest))),
    mean(shapes.map((one) => one.entropy)),
    +!!profile.name,
    +!!profile.picture,
    +!!profile.about,
    +!!profile.nip05,
    profile.about ? aboutScore : 0,
    name.length >= 4 ? share(hosts, (host) => host.replace(/[^a-z0-9]/g, '').includes(name)) : 0,
    Math.min(5, vouches),
    text,
    at([...sorted].reverse(), 0),
    sorted[0] ?? 0,
    Math.sqrt(mean(scores.map((one) => (one - text) ** 2)))
  ]
}
