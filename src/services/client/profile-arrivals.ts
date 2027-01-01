import { Event } from 'nostr-tools'

const NOTIFY_MS = 50

/**
 * Tells names on screen the moment a profile arrives, instead of when every relay has answered.
 * Profiles that land together are announced together.
 */
export class ProfileArrivals {
  private listeners = new Map<string, Set<(event: Event) => void>>()
  private waiting = new Map<string, Event>()
  private timer: ReturnType<typeof setTimeout> | undefined

  subscribe(pubkey: string, listener: (event: Event) => void) {
    const listeners = this.listeners.get(pubkey) ?? new Set()
    listeners.add(listener)
    this.listeners.set(pubkey, listeners)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0 && this.listeners.get(pubkey) === listeners) {
        this.listeners.delete(pubkey)
      }
    }
  }

  announce(event: Event) {
    this.waiting.set(event.pubkey, event)
    this.timer ??= setTimeout(() => this.flush(), NOTIFY_MS)
  }

  private flush() {
    this.timer = undefined
    const arrived = this.waiting
    this.waiting = new Map()
    arrived.forEach((event, pubkey) => {
      this.listeners.get(pubkey)?.forEach((listener) => listener(event))
    })
  }
}

/** One newest profile per person. */
export function isNewerProfile(next: Event, current: Event | undefined) {
  return !current || next.created_at > current.created_at
}
