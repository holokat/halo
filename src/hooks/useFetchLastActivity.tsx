import { ARCHIVE_RELAY_URLS, DEFAULT_READ_RELAY_URLS, ExtendedKind } from '@/constants'
import client from '@/services/client.service'
import indexedDb from '@/services/indexed-db.service'
import { kinds } from 'nostr-tools'
import { useEffect, useState } from 'react'

const DAY = 24 * 60 * 60 * 1000
const MEMORY_MS = 5 * 60 * 1000
const DISK_MS = DAY / 2

const WAIT_MS = 4000
/** One question holds this many people, each with their own newest note. Relays allow about ten. */
const PEOPLE_PER_QUESTION = 10
/** Relays that answer quickly and, together, have seen nearly everybody. */
const FIRST_RELAYS = [...DEFAULT_READ_RELAY_URLS, 'wss://relay.ditto.pub']
const OWN_RELAYS_EACH = 4
const MAX_OWN_RELAYS = 40

/** What counts as being around: anything somebody writes or shares. */
const KINDS = [
  kinds.ShortTextNote,
  kinds.Repost,
  kinds.GenericRepost,
  kinds.LongFormArticle,
  ExtendedKind.PICTURE,
  ExtendedKind.COMMENT,
  21,
  22
]

/** When somebody last posted, in milliseconds. `null` means no note was found anywhere. */
export type TLastActivity = Map<string, number | null>

const cache = new Map<string, { at: number | null; checkedAt: number }>()

async function inParallel<T>(items: T[], count: number, work: (item: T) => Promise<void>) {
  const queue = [...items]
  await Promise.all(
    Array.from({ length: count }, async () => {
      for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item)
    })
  )
}

const chunk = <T,>(items: T[], size: number) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size)
  )

/**
 * Finds when people last posted. Somebody is only in the map once that is known, so nobody looks
 * quiet just because the answer isn't there yet.
 */
export function useFetchLastActivity(pubkeys: string[], enabled = false) {
  const [activity, setActivity] = useState<TLastActivity>(new Map())
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    if (!enabled || !pubkeys.length) return

    let isCancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const found: TLastActivity = new Map()
    const show = () => {
      timer = undefined
      if (!isCancelled) setActivity(new Map(found))
    }
    const learn = (pubkey: string, at: number | null) => {
      found.set(pubkey, at)
      cache.set(pubkey, { at, checkedAt: Date.now() })
      timer ??= setTimeout(show, 200)
    }

    const newest = new Map<string, number>()
    const isRecent = (pubkey: string) => (newest.get(pubkey) ?? 0) > Date.now() - 30 * DAY

    /** Asks one relay when each of these people last posted. A relay that is away is asked once. */
    const askRelay = async (url: string, people: string[]) => {
      const ask = async (authors: string[]) => {
        if (isCancelled) return
        const events = await client
          .fetchEvents(
            [url],
            authors.map((author) => ({ kinds: KINDS, authors: [author], limit: 1 })),
            { timeoutMs: WAIT_MS }
          )
          .catch(() => [])
        for (const event of events) {
          const at = Math.min(event.created_at * 1000, Date.now())
          newest.set(event.pubkey, Math.max(at, newest.get(event.pubkey) ?? 0))
        }
        for (const author of authors) if (isRecent(author)) learn(author, newest.get(author)!)
      }
      const [first, ...rest] = chunk(people, PEOPLE_PER_QUESTION)
      const started = Date.now()
      await ask(first)
      const isAway = Date.now() - started >= WAIT_MS && !first.some((one) => newest.has(one))
      if (!isAway) await inParallel(rest, 4, ask)
    }

    const look = async (people: string[]) => {
      const [lists] = await Promise.all([
        Promise.all(
          chunk(people, 60).map((some) =>
            client
              .ensureAuthorRelayLists(some)
              .catch(() => some.map(() => ({ write: [] as string[] })))
          )
        ),
        ...FIRST_RELAYS.map((url) => askRelay(url, people))
      ])
      if (isCancelled) return

      // Whoever seems quiet is looked up where they post themselves, before Halo says so.
      const quiet = people.filter((pubkey) => !isRecent(pubkey))
      const own = new Map<string, string[]>()
      if (quiet.length) ARCHIVE_RELAY_URLS.forEach((url) => own.set(url, quiet))
      const asked = new Set(
        [...FIRST_RELAYS, ...ARCHIVE_RELAY_URLS].map((url) => new URL(url).host)
      )
      lists.flat().forEach((list, i) => {
        if (isRecent(people[i])) return
        for (const url of list.write.slice(0, OWN_RELAYS_EACH)) {
          if (!URL.canParse(url) || !url.startsWith('wss://')) continue
          const { host } = new URL(url)
          if (asked.has(host) || host.endsWith('.onion')) continue
          own.set(url, [...(own.get(url) ?? []), people[i]])
        }
      })
      const relays = [...own].sort((a, b) => b[1].length - a[1].length).slice(0, MAX_OWN_RELAYS)
      const left = new Map<string, number>()
      for (const [, some] of relays) {
        for (const pubkey of some) left.set(pubkey, (left.get(pubkey) ?? 0) + 1)
      }
      for (const pubkey of people) {
        if (!left.has(pubkey)) learn(pubkey, newest.get(pubkey) ?? null)
      }
      await inParallel(relays, 20, async ([url, some]) => {
        await askRelay(url, some)
        if (isCancelled) return
        for (const pubkey of some) {
          left.set(pubkey, left.get(pubkey)! - 1)
          if (!left.get(pubkey)) learn(pubkey, newest.get(pubkey) ?? null)
        }
      })
    }

    const run = async () => {
      const now = Date.now()
      setIsLoading(true)

      for (const pubkey of pubkeys) {
        const known = cache.get(pubkey)
        if (known && now - known.checkedAt < MEMORY_MS) found.set(pubkey, known.at)
      }
      const stored = await indexedDb
        .getManyLastActivity(pubkeys.filter((pubkey) => !found.has(pubkey)))
        .catch(() => new Map<string, { lastPostTimestamp: number | null; checkedAt: number }>())
      stored.forEach(({ lastPostTimestamp: at, checkedAt }, pubkey) => {
        // "Nothing found" may only mean that a relay was away, so it is looked up again.
        if (at && now - checkedAt < DISK_MS) found.set(pubkey, at)
      })
      show()

      const missing = pubkeys.filter((pubkey) => !found.has(pubkey))
      if (missing.length) await look(missing)
      if (isCancelled) return

      clearTimeout(timer)
      show()
      setIsLoading(false)
      void indexedDb
        .putManyLastActivity(
          Array.from(found, ([pubkey, at]) => ({
            pubkey,
            lastPostTimestamp: at,
            checkedAt: cache.get(pubkey)?.checkedAt ?? 0
          })).filter(({ lastPostTimestamp, checkedAt }) => lastPostTimestamp && checkedAt >= now)
        )
        .catch(() => undefined)
    }
    void run()

    return () => {
      isCancelled = true
      clearTimeout(timer)
    }
  }, [pubkeys, enabled])

  return { activity, isLoading }
}
