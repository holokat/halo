import { compareEvents } from '@/lib/compare-events'
import { Event, Filter } from 'nostr-tools'
import type { AbstractRelay } from 'nostr-tools/abstract-relay'

const TIMEOUT_MS = 6000
/** With a copy already on this device, a slow relay is not worth the full wait. */
const TIMEOUT_WITH_COPY_MS = 3000
/** Once most relays have answered, the rest get this long to offer something newer. */
const LAST_CALL_MS = 500
/** "There is no list" deserves a little more doubt. */
const LAST_CALL_FOR_NOTHING_MS = 1500

type TPool = { ensureRelay(url: string): Promise<Pick<AbstractRelay, 'subscribe'>> }

/** Relays that are down say nothing about the list, so this many that did answer are enough. */
const ENOUGH_ANSWERS = 4

export type TOwnListResult = {
  event: Event | null
  confirmed: boolean
  /** Every relay that was asked, and whether it answered. */
  relays: { url: string; answered: boolean }[]
}

/**
 * The newest copy of a list that is about to be changed and published again. Publishing replaces
 * the whole list, so "no relay answered" must never be mistaken for "the list is empty":
 * `confirmed` is true only when most of the relays answered, or several did and one of `home`,
 * the relays the person publishes to, is among them.
 */
export function findNewestList(
  pool: TPool,
  urls: string[],
  filter: Filter,
  known: Event | null = null,
  home: string[] = []
): Promise<TOwnListResult> {
  const relays = Array.from(new Set(urls))
  const majority = Math.max(1, Math.ceil(relays.length / 2))

  return new Promise((resolve) => {
    let event = known
    const answers = new Set<string>()
    let finished = 0
    let settled = false
    let lastCall: ReturnType<typeof setTimeout> | undefined
    const subs: { close: () => void }[] = []

    const isConfirmed = () =>
      answers.size >= majority ||
      (answers.size >= ENOUGH_ANSWERS && (!home.length || home.some((url) => answers.has(url))))

    const settle = () => {
      if (settled) return
      settled = true
      clearTimeout(lastCall)
      clearTimeout(timeout)
      subs.forEach((sub) => sub.close())
      resolve({
        event,
        confirmed: isConfirmed(),
        relays: relays.map((url) => ({ url, answered: answers.has(url) }))
      })
    }
    const timeout = setTimeout(settle, known ? TIMEOUT_WITH_COPY_MS : TIMEOUT_MS)

    if (!relays.length) return settle()

    relays.forEach((url) => {
      let done = false
      const finish = (hasAnswered: boolean) => {
        if (done || settled) return
        done = true
        finished++
        if (hasAnswered) answers.add(url)
        if (finished >= relays.length) settle()
        else if (isConfirmed()) {
          lastCall ??= setTimeout(settle, event ? LAST_CALL_MS : LAST_CALL_FOR_NOTHING_MS)
        }
      }

      pool
        .ensureRelay(url)
        .then((relay) => {
          if (settled) return
          const sub = relay.subscribe([filter], {
            onevent: (found) => {
              if (!event || compareEvents(found, event) > 0) event = found
            },
            oneose: () => finish(true),
            onclose: () => finish(false),
            // Silence is not an answer, so our own timeout has to come first.
            eoseTimeout: TIMEOUT_MS * 2
          })
          subs.push(sub)
        })
        .catch(() => finish(false))
    })
  })
}
