import { loadWithoutReload } from '@/lib/background-load'
import { isWritten } from '@/lib/reply-spam'
import type { StrangerProfile } from '@/lib/stranger-features'
import type { Event } from 'nostr-tools'

type Judge = (
  notes: readonly Event[],
  profile: StrangerProfile,
  vouches: number
) => { isSpam: boolean }
type Finding = { isSpam: boolean; at: number }
type Options = {
  loadJudge?: () => Promise<Judge>
  storage?: Pick<Storage, 'getItem' | 'setItem'>
  now?: () => number
  patience?: number
}

const STORAGE_KEY = 'halo.strangers.v1'
const DAY = 86400
const MAX_NOTES = 30
const MAX_PEOPLE = 2000
const AT_ONCE = 24
/** How long somebody's reply waits for a closer look. The look goes on after that. */
const PATIENCE_MS = 1200

const loadModel = () =>
  loadWithoutReload(() => import('@/lib/stranger-check')).then((module) => module.judgeStranger)

function browserStorage() {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage
  } catch {
    return undefined
  }
}

/**
 * Judges people nobody you follow vouches for, on this device, with a model trained on how spammers
 * write and behave. What is on the page already gives a first answer. Then their latest notes are
 * read, and what was found is remembered: two weeks for a spammer, a day for everybody else.
 */
export class StrangersService {
  /** Set by the client, which knows the relays. Notes go back in through `ingest`. */
  loadNotes?: (pubkeys: string[]) => Promise<unknown>
  /** Set by the client: what is known of somebody's profile. */
  getProfile: (pubkey: string) => StrangerProfile = () => ({})
  /** Set by the trust provider: how many of the people you follow follow somebody. */
  getVouches: (pubkey: string) => number = () => 0

  private judge?: Judge
  private loading?: Promise<void>
  private readonly notes = new Map<string, Map<string, Event>>()
  private readonly findings = new Map<string, Finding>()
  private readonly guesses = new Map<string, { size: number; isSpam: boolean }>()
  private readonly wanted = new Set<string>()
  private readonly asked = new Set<string>()
  private readonly waited = new Set<string>()
  private readonly listeners = new Set<() => void>()
  private isLooking = false
  private version = 0
  private readonly options: Options

  constructor(options: Options = {}) {
    this.options = options
    try {
      const kept = JSON.parse(this.storage?.getItem(STORAGE_KEY) ?? '[]') as [
        string,
        0 | 1,
        number
      ][]
      for (const [pubkey, isSpam, at] of kept) this.findings.set(pubkey, { isSpam: !!isSpam, at })
    } catch {
      // They are looked at again.
    }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
  getVersion = () => this.version

  ingest(events: readonly Event[]) {
    for (const event of events) {
      if (!isWritten(event)) continue
      const notes = this.notes.get(event.pubkey) ?? new Map<string, Event>()
      notes.set(event.id, event)
      if (notes.size > MAX_NOTES) {
        const oldest = [...notes.values()].reduce((a, b) => (b.created_at < a.created_at ? b : a))
        notes.delete(oldest.id)
      }
      // The ones met most recently stay longest.
      this.notes.delete(event.pubkey)
      this.notes.set(event.pubkey, notes)
      if (this.notes.size > MAX_PEOPLE) this.notes.delete(this.notes.keys().next().value!)
    }
  }

  /** True or false once somebody is known, or has waited long enough. Undefined means wait. */
  isSpammer = (pubkey: string): boolean | undefined => {
    const finding = this.findings.get(key(pubkey))
    if (finding) return finding.isSpam
    if (this.guess(pubkey)) return true
    return this.waited.has(pubkey) ? false : undefined
  }

  /** Ask for a closer look at these people. Safe to call again and again. */
  want(pubkeys: readonly string[]) {
    const now = this.now()
    const fresh = pubkeys.filter((pubkey) => {
      const finding = this.findings.get(key(pubkey))
      const isCurrent = finding && now - finding.at < (finding.isSpam ? 14 : 1) * DAY
      return !isCurrent && !this.asked.has(pubkey)
    })
    if (!fresh.length) return
    for (const pubkey of fresh) {
      this.asked.add(pubkey)
      this.wanted.add(pubkey)
    }
    setTimeout(() => {
      fresh.forEach((pubkey) => this.waited.add(pubkey))
      this.changed()
    }, this.options.patience ?? PATIENCE_MS)
    void this.preload()
    void this.look()
  }

  preload() {
    this.loading ??= (this.options.loadJudge ?? loadModel)().then(
      (judge) => {
        this.judge = judge
        this.changed()
      },
      () => {
        // Without the model everybody is shown. It is fetched again when it is needed next.
        this.loading = undefined
      }
    )
    return this.loading
  }

  private async look() {
    if (this.isLooking) return
    this.isLooking = true
    try {
      while (this.wanted.size) {
        // A moment for others on the same page to join.
        await pause(60)
        const people = [...this.wanted].slice(0, AT_ONCE)
        people.forEach((pubkey) => this.wanted.delete(pubkey))
        await Promise.all([this.preload(), this.loadNotes?.(people).catch(() => {})])
        if (!this.judge) {
          people.forEach((pubkey) => this.asked.delete(pubkey))
          return
        }
        for (const [index, pubkey] of people.entries()) {
          const notes = [...(this.notes.get(pubkey)?.values() ?? [])]
          const { isSpam } = this.judge(notes, this.getProfile(pubkey), this.getVouches(pubkey))
          // Hardly anything to go by: look again in an hour.
          const age = !isSpam && notes.length < 3 ? DAY - 3600 : 0
          this.findings.set(key(pubkey), { isSpam, at: this.now() - age })
          // The page stays smooth while many are judged.
          if (index % 4 === 3) await pause(0)
        }
        this.save()
        this.changed()
      }
    } finally {
      this.isLooking = false
    }
  }

  /** From what they wrote on this page alone. */
  private guess(pubkey: string) {
    const notes = this.notes.get(pubkey)
    if (!this.judge || !notes?.size) return false
    const known = this.guesses.get(pubkey)
    if (known?.size === notes.size) return known.isSpam
    const { isSpam } = this.judge(
      [...notes.values()],
      this.getProfile(pubkey),
      this.getVouches(pubkey)
    )
    if (this.guesses.size > MAX_PEOPLE) this.guesses.clear()
    this.guesses.set(pubkey, { size: notes.size, isSpam })
    return isSpam
  }

  private save() {
    const kept = [...this.findings].sort((a, b) => b[1].at - a[1].at).slice(0, MAX_PEOPLE)
    if (this.findings.size > MAX_PEOPLE * 2) {
      this.findings.clear()
      kept.forEach(([pubkey, finding]) => this.findings.set(pubkey, finding))
    }
    try {
      const rows = kept.map(([pubkey, { isSpam, at }]) => [pubkey, isSpam ? 1 : 0, at])
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(rows))
    } catch {
      // Private browsing or a full disk. They are looked at again next time.
    }
  }

  private changed() {
    this.version++
    this.listeners.forEach((listener) => listener())
  }
  private get storage() {
    return this.options.storage ?? browserStorage()
  }
  private now() {
    return this.options.now?.() ?? Math.floor(Date.now() / 1000)
  }
}

const key = (pubkey: string) => pubkey.slice(0, 16)
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const strangers = new StrangersService()
export default strangers
