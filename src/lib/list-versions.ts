import { compareEvents } from '@/lib/compare-events'
import { Event } from 'nostr-tools'

const getId = (event: Event) => event.tags.find(([name]) => name === 'd')?.[1] ?? ''

/** Relays can hold different versions of the same list. Only the newest one counts. */
export function keepNewestVersions(events: readonly Event[]) {
  const newest = new Map<string, Event>()
  events.forEach((event) => {
    const key = `${event.pubkey}:${getId(event)}`
    const known = newest.get(key)
    if (!known || compareEvents(event, known) > 0) newest.set(key, event)
  })
  return [...newest.values()]
}

/** Two versions in the same second leave relays to pick either, so a change is always later. */
export function getNextVersionTime(previous: Event | undefined, now: number) {
  return previous ? Math.max(now, previous.created_at + 1) : now
}
