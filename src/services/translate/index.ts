import { StorageKey } from '@/constants'
import { getStorageJson, setStorageJson } from '@/services/local-storage/persistence'

type TFile = [name: string, size: number, sha256: string]
type TModels = { base: string; pairs: Record<string, TFile[]> }
type TStep = { pair: string; files: TFile[] }
export type TRoute = { key: string; steps: TStep[]; size: number }
export type TRouteState = 'missing' | 'loading' | 'ready' | 'failed'
type TPreferences = { on: boolean; leave: string[] }
type TJob = {
  route: TRoute
  pieces: string[]
  resolve: (translated: Map<string, string>) => void
  reject: (error: Error) => void
}

const CACHE = 'halo-translate-1'
/** An open translator takes a few hundred megabytes, so it is let go when nobody needs it. */
const IDLE_MS = 180_000
const KEEP_PIECES = 4000
/** What Halo can tell apart but the models know under another name. */
const MODEL_NAMES: Record<string, string> = { hr: 'hbs', sr: 'hbs', bs: 'hbs' }

/** Chinese and Japanese put no space between sentences, and the models forget to add one. */
const spaced = (translated: string, written: string) =>
  /[。！？]/.test(written)
    ? translated.replace(/(?<=\p{Ll}['’]?[.!?])(?=\p{Lu})/gu, ' ')
    : translated

/**
 * Translates notes on this device, with Mozilla's Firefox models. Nothing anyone wrote is sent
 * anywhere: a language is downloaded the first time it is met, and the work happens here.
 */
class TranslateService {
  private models?: Promise<TModels>
  private loadedModels?: TModels
  private worker?: Worker
  private idleTimer?: ReturnType<typeof setTimeout>
  private jobs: TJob[] = []
  private running?: TJob
  private nextId = 1
  private done = new Map<string, string>()
  private kept = new Set<string>()
  private loading = new Map<string, number>()
  private failed = new Set<string>()
  private listeners = new Set<() => void>()
  private version = 0
  private preferences: TPreferences

  constructor() {
    const saved = getStorageJson<Partial<TPreferences>>(StorageKey.TRANSLATE_NOTES, {})
    this.preferences = {
      on: saved?.on !== false,
      leave: Array.isArray(saved?.leave) ? saved.leave.filter((l) => typeof l === 'string') : []
    }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }
  getVersion = () => this.version
  getPreferences = () => this.preferences

  private changed() {
    this.version++
    this.listeners.forEach((listener) => listener())
  }

  setPreferences(next: Partial<TPreferences>) {
    this.preferences = { ...this.preferences, ...next }
    setStorageJson(StorageKey.TRANSLATE_NOTES, this.preferences)
    this.changed()
  }

  /** Gets the list of languages, and which of them are already here. */
  async prepare() {
    this.models ??= Promise.all([import('./models.json'), this.readKept()]).then(([models]) => {
      this.loadedModels = models.default as unknown as TModels
      this.changed()
      return this.loadedModels
    })
    this.models.catch(() => {
      this.models = undefined
    })
    return this.models
  }

  private async readKept() {
    try {
      const requests = await (await caches.open(CACHE)).keys()
      const pairs = new Map<string, number>()
      for (const { url } of requests) {
        const pair = url.split('/').at(-2)!
        pairs.set(pair, (pairs.get(pair) ?? 0) + 1)
      }
      const { pairs: known } = (await import('./models.json')).default as unknown as TModels
      pairs.forEach((count, pair) => {
        if (known[pair]?.length === count) this.kept.add(pair)
      })
    } catch {
      // Some private windows have no storage. Languages are fetched again next time.
    }
  }

  /** How to get from one language to another: directly, or through English. */
  getRoute(from: string, to: string): TRoute | undefined {
    const pairs = this.loadedModels?.pairs
    if (!pairs) return undefined
    const source = MODEL_NAMES[from] ?? from
    const target = to === 'zh-Hant' ? to : to.split('-')[0]
    if (from === to || from.split('-')[0] === target.split('-')[0]) return undefined
    const names =
      source === 'en' || target === 'en'
        ? [`${source}-${target}`]
        : [`${source}-en`, `en-${target}`]
    if (names.some((name) => !pairs[name])) return undefined
    const steps = names.map((pair) => ({ pair, files: pairs[pair] }))
    return { key: names.join('+'), steps, size: this.sizeOf(names) }
  }

  private sizeOf(names: string[]) {
    return names.reduce(
      (sum, name) =>
        sum + (this.loadedModels?.pairs[name]?.reduce((size, file) => size + file[1], 0) ?? 0),
      0
    )
  }

  /** What is still to be downloaded for a route, in bytes. */
  getMissingSize = (route: TRoute) =>
    this.sizeOf(route.steps.map(({ pair }) => pair).filter((pair) => !this.kept.has(pair)))

  getState(route: TRoute): TRouteState {
    if (this.failed.has(route.key)) return 'failed'
    if (route.steps.every(({ pair }) => this.kept.has(pair))) return 'ready'
    return this.loading.has(route.key) ? 'loading' : 'missing'
  }
  getProgress = (route: TRoute) => this.loading.get(route.key) ?? 0

  getKept() {
    return [...this.kept].map((pair) => {
      const [, from, to] = pair.match(/^(zh-Hant|[a-z]+)-(.+)$/)!
      return { pair, from, to, size: this.sizeOf([pair]) }
    })
  }

  async remove(pair: string) {
    const cache = await caches.open(CACHE)
    const requests = await cache.keys()
    await Promise.all(
      requests.filter(({ url }) => url.split('/').at(-2) === pair).map((r) => cache.delete(r))
    )
    this.kept.delete(pair)
    this.stop()
    this.changed()
  }

  /** Translations made earlier, if all of them are still here. */
  peek(route: TRoute, pieces: string[]): Map<string, string> | undefined {
    const found = new Map<string, string>()
    for (const piece of pieces) {
      const translated = this.done.get(`${route.key} ${piece}`)
      if (translated === undefined) return undefined
      found.set(piece, translated)
    }
    return found
  }

  /** Returns the work and a way to call it off, for a note that has scrolled away. */
  translate(route: TRoute, pieces: string[]) {
    let job: TJob
    const result = new Promise<Map<string, string>>((resolve, reject) => {
      job = { route, pieces, resolve, reject }
      // The note asked for last is the one being looked at.
      this.jobs.push(job)
    })
    this.next()
    const cancel = () => {
      this.jobs = this.jobs.filter((other) => other !== job)
    }
    return { result, cancel }
  }

  retry(route: TRoute) {
    this.failed.delete(route.key)
    this.changed()
  }

  private next() {
    if (this.running) return
    const job = this.jobs.pop()
    if (!job) {
      this.idleTimer = setTimeout(() => this.stop(), IDLE_MS)
      return
    }
    clearTimeout(this.idleTimer)
    const ready = this.peek(job.route, job.pieces)
    if (ready) {
      job.resolve(ready)
      this.next()
      return
    }
    if (this.failed.has(job.route.key)) {
      job.reject(new Error('This language could not be loaded'))
      this.next()
      return
    }
    this.running = job
    this.run(job)
  }

  private run({ route, pieces }: TJob) {
    const id = this.nextId++
    const worker = (this.worker ??= new Worker('/translate/translator.js'))
    const isDownload = this.getState(route) !== 'ready'
    if (isDownload) {
      this.loading.set(route.key, 0)
      this.changed()
    }
    worker.onerror = (event) => {
      event.preventDefault()
      this.worker?.terminate()
      this.worker = undefined
      this.finish(route, new Error('The translator stopped'))
    }
    worker.onmessage = ({ data }) => {
      if (data.id !== id) return
      if (typeof data.progress === 'number') {
        if (!isDownload) return
        this.loading.set(route.key, data.progress)
        this.changed()
      } else if (data.error) {
        this.finish(route, new Error(data.error))
      } else {
        const translated = new Map<string, string>()
        pieces.forEach((piece, index) => {
          const text = spaced((data.texts[index] as string).trim(), piece) || piece
          translated.set(piece, text)
          this.done.set(`${route.key} ${piece}`, text)
        })
        for (const key of this.done.keys()) {
          if (this.done.size <= KEEP_PIECES) break
          this.done.delete(key)
        }
        this.finish(route, translated)
      }
    }
    worker.postMessage({ id, base: this.loadedModels!.base, route: route.steps, texts: pieces })
  }

  private finish(route: TRoute, outcome: Map<string, string> | Error) {
    const job = this.running
    this.running = undefined
    const wasLoading = this.loading.delete(route.key)
    if (outcome instanceof Error) {
      console.warn('Translation failed:', outcome.message)
      this.failed.add(route.key)
      job?.reject(outcome)
      this.changed()
    } else {
      route.steps.forEach(({ pair }) => this.kept.add(pair))
      job?.resolve(outcome)
      if (wasLoading) this.changed()
    }
    this.next()
  }

  private stop() {
    clearTimeout(this.idleTimer)
    if (this.running) return
    this.worker?.terminate()
    this.worker = undefined
  }
}

export default new TranslateService()
