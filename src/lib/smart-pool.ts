import { SimplePool } from 'nostr-tools'
import { AbstractRelay } from 'nostr-tools/abstract-relay'
import { loadFastVerify, verifyEvent } from '@/lib/fast-verify'
import { normalizeRelayConnectionUrl } from '@/lib/url'

const DEFAULT_CONNECTION_TIMEOUT = 5_000
const CLEANUP_THRESHOLD = 15
const CLEANUP_INTERVAL = 30_000
const IDLE_TIMEOUT = 10_000
/** A relay that can't be reached is left alone this long, then twice as long each time. */
const FIRST_REST = 15_000
const LONGEST_REST = 5 * 60_000

export class SmartPool extends SimplePool {
  private relayIdleTracker = new Map<string, number>()
  private resting = new Map<string, { until: number; failures: number }>()

  constructor() {
    super({ enablePing: true })
    this.verifyEvent = verifyEvent
    void loadFastVerify()
    globalThis.addEventListener?.('online', () => this.resting.clear())

    // Keep relay count bounded on long sessions.
    const cleanupInterval = setInterval(() => this.cleanIdleRelays(), CLEANUP_INTERVAL)
    cleanupInterval.unref?.()
  }

  async ensureRelay(url: string): Promise<AbstractRelay> {
    const connectionUrl = normalizeRelayConnectionUrl(url)
    if (!connectionUrl) {
      throw new Error('Invalid relay URL')
    }

    const startedAt = Date.now()
    if (startedAt < (this.resting.get(connectionUrl)?.until ?? 0)) {
      throw new Error('This relay can’t be reached right now')
    }

    if (
      !this.relayIdleTracker.has(connectionUrl) &&
      this.relayIdleTracker.size > CLEANUP_THRESHOLD
    ) {
      this.cleanIdleRelays()
    }
    this.relayIdleTracker.set(connectionUrl, Date.now())
    try {
      const relay = await super.ensureRelay(connectionUrl, {
        connectionTimeout: DEFAULT_CONNECTION_TIMEOUT
      })
      this.resting.delete(connectionUrl)
      return relay
    } catch (error) {
      const last = this.resting.get(connectionUrl)
      // Everybody who waited for the same attempt fails together, and that counts once.
      if (!last || last.until <= startedAt) {
        const failures = (last?.failures ?? 0) + 1
        const rest = Math.min(FIRST_REST * 2 ** (failures - 1), LONGEST_REST)
        this.resting.set(connectionUrl, { until: Date.now() + rest, failures })
      }
      throw error
    }
  }

  /** Tries these relays again right away, when somebody is waiting for exactly them. */
  wake(urls: string[]) {
    for (const url of urls) {
      const connectionUrl = normalizeRelayConnectionUrl(url)
      const rest = connectionUrl && this.resting.get(connectionUrl)
      if (rest) rest.until = 0
    }
  }

  close(relayUrls: string[]) {
    const connectionUrls = relayUrls
      .map((url) => normalizeRelayConnectionUrl(url))
      .filter((url): url is string => Boolean(url))

    connectionUrls.forEach((url) => this.relayIdleTracker.delete(url))
    super.close(connectionUrls)
  }

  getTrackedRelayUrls() {
    return Array.from(this.relays.keys())
  }

  getTrackedRelayStates() {
    return Array.from(this.relays.values()).map((relay) => ({
      url: relay.url,
      connected: relay.connected,
      subscriptionCount: relay.openSubs.size
    }))
  }

  private cleanIdleRelays() {
    const idleRelays: string[] = []
    this.relays.forEach((relay, url) => {
      if (!relay.connected || relay.openSubs.size > 0) return

      const lastActivity = this.relayIdleTracker.get(url) ?? 0
      if (Date.now() - lastActivity < IDLE_TIMEOUT) return

      idleRelays.push(url)
      this.relayIdleTracker.delete(url)
    })

    if (idleRelays.length > 0) {
      this.close(idleRelays)
    }
  }
}
