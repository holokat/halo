import { matchFilter, verifyEvent, type Event, type Filter } from 'nostr-tools'
import type { NoteReference } from './note'

// Fixed outbound hosts prevent note pointers from becoming a request proxy.
export const PREVIEW_RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net']
const RELAY_TIMEOUT_MS = 3500
const MAX_EVENT_BYTES = 64 * 1024

export function previewRelays(hints: string[]) {
  const allowed = hints
    .map((hint) => hint.replace(/\/$/, ''))
    .filter((hint) => PREVIEW_RELAYS.includes(hint))
  return [...new Set([...allowed, ...PREVIEW_RELAYS])]
}

export async function queryRelay(relay: string, filter: Filter): Promise<Event[]> {
  let socket: WebSocket | null = null
  const controller = new AbortController()
  let expire: (() => void) | undefined
  const timer = setTimeout(() => {
    controller.abort()
    expire?.()
  }, RELAY_TIMEOUT_MS)
  try {
    const response = await fetch(relay.replace(/^wss:/, 'https:'), {
      headers: { Upgrade: 'websocket' },
      signal: controller.signal,
      redirect: 'manual'
    })
    socket = response.webSocket
    if (!socket) return []
    socket.accept()
    const subscription = crypto.randomUUID()
    const events: Event[] = []
    return await new Promise<Event[]>((resolve) => {
      const finish = () => resolve(events)
      expire = finish
      socket!.addEventListener('message', (message) => {
        if (typeof message.data !== 'string' || message.data.length > MAX_EVENT_BYTES) return
        try {
          const packet: unknown = JSON.parse(message.data)
          if (!Array.isArray(packet) || packet[1] !== subscription) return
          if (packet[0] === 'EOSE' || packet[0] === 'CLOSED') {
            finish()
            return
          }
          if (packet[0] !== 'EVENT' || events.length >= 3) return
          const event = packet[2] as Event
          if (event && verifyEvent(event) && matchFilter(filter, event)) {
            events.push(event)
            if (filter.ids) finish()
          }
        } catch {
          /* Ignore malformed or invalid relay messages. */
        }
      })
      socket!.addEventListener('close', finish)
      socket!.addEventListener('error', finish)
      socket!.send(JSON.stringify(['REQ', subscription, filter]))
    })
  } catch {
    return []
  } finally {
    clearTimeout(timer)
    if (socket) {
      try {
        socket.close(1000, 'Preview complete')
      } catch {
        /* Already closed. */
      }
    }
  }
}

export async function fetchNote(reference: NoteReference): Promise<Event | null> {
  const results = await Promise.all(
    previewRelays(reference.relays).map((relay) => queryRelay(relay, reference.filter))
  )
  return results.flat().sort((a, b) => b.created_at - a.created_at)[0] ?? null
}

export async function fetchProfile(pubkey: string): Promise<Event | undefined> {
  const filter = { authors: [pubkey], kinds: [0], limit: 1 }
  const results = await Promise.all(PREVIEW_RELAYS.map((relay) => queryRelay(relay, filter)))
  return results.flat().sort((a, b) => b.created_at - a.created_at)[0]
}
