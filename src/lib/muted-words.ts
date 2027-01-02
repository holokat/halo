import { Event, kinds } from 'nostr-tools'
import { hasMutedHashtag } from './event'

/** Tags that hold something people read: titles, summaries, and the answers of a poll. */
const WRITTEN_TAGS = new Map([
  ['title', 1],
  ['subject', 1],
  ['summary', 1],
  ['option', 2]
])

const originals = new WeakMap<Event, Event>()
const texts = new WeakMap<Event, string>()

function plain(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ')
}

/** A reshare can carry the note it reshares. Then that note is what counts, not the code around it. */
function originalOf(event: Event): Event {
  if (event.kind !== kinds.Repost && event.kind !== kinds.GenericRepost) return event
  const known = originals.get(event)
  if (known) return known
  let original = event
  try {
    const carried = JSON.parse(event.content)
    if (typeof carried?.content === 'string' && Array.isArray(carried.tags)) original = carried
  } catch {
    // It only points to the note, which is checked once it has been fetched.
  }
  originals.set(event, original)
  return original
}

/** Everything a note says. Its hashtags are in here too, also those that are not in its text. */
function textOf(event: Event) {
  const known = texts.get(event)
  if (known !== undefined) return known
  const parts = [event.content]
  event.tags.forEach((tag) => {
    if (tag[0] === 't' && tag[1]) parts.push(`#${tag[1].replace(/^#/, '')}`)
    const written = tag[WRITTEN_TAGS.get(tag[0]) ?? -1]
    if (written) parts.push(written)
  })
  const text = plain(parts.join('\n'))
  texts.set(event, text)
  return text
}

/**
 * Whether a note has a muted word or hashtag in it. A muted word is found anywhere: on its own, as
 * a hashtag, or joined to one. `names` are other texts to look in, such as the writer's name.
 */
export function makeMutedWordsCheck(mutedWords: string[], mutedTags: string[]) {
  const words = mutedWords.map((word) => plain(word).trim()).filter(Boolean)
  // Hashtags have no spaces, so "world cup" is #worldcup there.
  const joined = words
    .filter((word) => word.includes(' '))
    .map((word) => `#${word.replace(/ /g, '')}`)
  const wanted = [...words, ...joined]

  return (event: Event, ...names: (string | undefined)[]) => {
    if (!wanted.length && !mutedTags.length) return false
    const original = originalOf(event)
    if (mutedTags.length && hasMutedHashtag(original, mutedTags)) return true
    if (!wanted.length) return false
    const text = textOf(original)
    if (wanted.some((word) => text.includes(word))) return true
    return names.some((name) => {
      if (!name) return false
      const written = plain(name)
      return words.some((word) => written.includes(word))
    })
  }
}
