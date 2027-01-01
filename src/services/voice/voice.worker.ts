/**
 * Turns speech into text on this device, with TinyASR (WebAssembly). The sound never leaves the
 * browser: only the model is downloaded, once, and kept for next time.
 */
import type { TVoiceModel } from './models'
import type { TVoiceReply, TVoiceRequest } from './protocol'
import type { TVoiceWord } from './words'

type TEngine = {
  memory: WebAssembly.Memory
  tinyasr_alloc: (bytes: number) => number
  tinyasr_dealloc: (pointer: number, bytes: number) => void
  tinyasr_load: (...args: number[]) => number
  tinyasr_free: (models: number) => void
  tinyasr_clock: () => number
  tinyasr_session_new: (...args: number[]) => number
  tinyasr_session_push: (session: number, samples: number, count: number) => number
  tinyasr_session_finish: (session: number) => number
  tinyasr_session_free: (session: number) => void
}

type TEngineEvent =
  | { type: 'commit'; words: TVoiceWord[] }
  | { type: 'partial'; open: TVoiceWord[]; tail: TVoiceWord[] }
  | { type: 'eou' }

const CACHE = 'halo-voice-1'
const ERROR_BYTES = 512
/** 1 is the fastest. Wider searches are slower here and hardly better. */
const BEAM = 1

const scope = self as unknown as {
  postMessage: (message: TVoiceReply) => void
  onmessage: ((event: MessageEvent<TVoiceRequest>) => void) | null
}

let engine: TEngine | undefined
let loaded: { id: string; pointer: number } | undefined
let speech: { session: number; pointer: number } | undefined
const cancelled = new Set<number>()

/** A tiny module that only runs where the faster instructions exist. */
const hasRelaxedSimd = () =>
  WebAssembly.validate(
    new Uint8Array([
      0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1, 13, 0, 65, 1, 253,
      15, 65, 2, 253, 15, 253, 128, 2, 11
    ])
  )

async function openCache() {
  try {
    return await caches.open(CACHE)
  } catch {
    // Some private windows have no storage. Voice still works; it is fetched again next time.
    return undefined
  }
}

async function download(
  url: string,
  {
    onBytes,
    isValid
  }: { onBytes?: (count: number) => void; isValid?: (b: Uint8Array) => boolean } = {}
) {
  const cache = await openCache()
  const kept = await cache?.match(url).catch(() => undefined)
  if (kept) {
    const bytes = new Uint8Array(await kept.arrayBuffer())
    onBytes?.(bytes.length)
    return bytes
  }

  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error(`${url}: ${response.status}`)
  const chunks: Uint8Array[] = []
  let length = 0
  const reader = response.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    length += value.length
    onBytes?.(value.length)
  }
  const bytes = new Uint8Array(length)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  // After a release a missing file answers with the home page, which must not be kept.
  if (isValid && !isValid(bytes)) throw new Error(`${url} is not the expected file`)
  await cache?.put(url, new Response(bytes)).catch(() => undefined)
  return bytes
}

async function downloadModel(model: TVoiceModel, onProgress: (progress: number) => void) {
  let received = 0
  const parts: Uint8Array[] = []
  for (const url of model.urls) {
    parts.push(
      await download(url, {
        onBytes: (count) => {
          received += count
          onProgress(Math.min(1, received / model.bytes))
        }
      })
    )
  }
  const packed = new Uint8Array(await new Blob(parts as BlobPart[]).arrayBuffer())
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', packed))
  const sha256 = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
  if (sha256 !== model.sha256) {
    const cache = await openCache()
    await Promise.all(model.urls.map((url) => cache?.delete(url)))
    throw new Error(`${model.id} did not arrive whole`)
  }
  const unpacked = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(unpacked).arrayBuffer())
}

const memory = () => new Uint8Array(engine!.memory.buffer)

function readText(pointer: number) {
  if (!pointer) return ''
  const bytes = memory()
  let end = pointer
  while (bytes[end]) end++
  return new TextDecoder().decode(bytes.slice(pointer, end))
}

function withBytes<T>(bytes: Uint8Array, run: (pointer: number, length: number) => T) {
  const pointer = engine!.tinyasr_alloc(bytes.length)
  memory().set(bytes, pointer)
  try {
    return run(pointer, bytes.length)
  } finally {
    engine!.tinyasr_dealloc(pointer, bytes.length)
  }
}

/** Runs a call that answers with a pointer, or with nothing and a reason. */
function orThrow(call: (reason: number, length: number) => number) {
  return withBytes(new Uint8Array(ERROR_BYTES), (reason, length) => {
    const pointer = call(reason, length)
    if (!pointer) throw new Error(readText(reason) || 'The speech engine did not start')
    return pointer
  })
}

async function load(model: TVoiceModel, onProgress: (progress: number) => void) {
  if (loaded?.id === model.id) return
  const file = hasRelaxedSimd() ? '/voice/tinyasr-relaxed.wasm' : '/voice/tinyasr.wasm'
  const [code, pauses, words] = await Promise.all([
    engine
      ? undefined
      : download(file, { isValid: (b) => WebAssembly.validate(b as BufferSource) }),
    download('/voice/silero-vad.onnx', { isValid: (bytes) => bytes.length > 1_000_000 }),
    downloadModel(model, onProgress)
  ])
  if (code) {
    const { instance } = await WebAssembly.instantiate(code as BufferSource, {
      env: { now: () => performance.now() / 1000 }
    })
    engine = instance.exports as unknown as TEngine
  }
  if (loaded) {
    engine!.tinyasr_free(loaded.pointer)
    loaded = undefined
  }
  const pointer = withBytes(words, (wordsAt, wordsLength) =>
    withBytes(pauses, (pausesAt, pausesLength) =>
      orThrow((reason, length) =>
        engine!.tinyasr_load(wordsAt, wordsLength, pausesAt, pausesLength, reason, length)
      )
    )
  )
  loaded = { id: model.id, pointer }
}

function report(session: number, json: string) {
  for (const event of JSON.parse(json || '[]') as TEngineEvent[]) {
    if (event.type === 'commit') {
      scope.postMessage({ type: 'final', session, words: event.words })
      scope.postMessage({ type: 'open', session, words: [] })
    } else if (event.type === 'partial') {
      scope.postMessage({ type: 'open', session, words: [...event.open, ...event.tail] })
    }
  }
}

function endSpeech() {
  if (speech) engine!.tinyasr_session_free(speech.pointer)
  speech = undefined
}

async function handle(request: TVoiceRequest) {
  const { session } = request
  if (request.type === 'start') {
    endSpeech()
    await load(request.model, (progress) =>
      scope.postMessage({ type: 'progress', session, progress })
    )
    if (cancelled.has(session)) return
    const language = new TextEncoder().encode(`${request.model.language}\0`)
    const pointer = withBytes(language, (at) =>
      orThrow((reason, length) =>
        engine!.tinyasr_session_new(
          loaded!.pointer,
          at,
          engine!.tinyasr_clock(),
          BEAM,
          0,
          reason,
          length
        )
      )
    )
    speech = { session, pointer }
    scope.postMessage({ type: 'ready', session })
    return
  }

  if (speech?.session !== session) return
  if (request.type === 'audio') {
    const { samples } = request
    const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength)
    withBytes(bytes, (at) =>
      report(session, readText(engine!.tinyasr_session_push(speech!.pointer, at, samples.length)))
    )
  } else if (request.type === 'stop') {
    report(session, readText(engine!.tinyasr_session_finish(speech.pointer)))
    endSpeech()
    scope.postMessage({ type: 'stopped', session })
  } else {
    endSpeech()
  }
}

// One thing at a time, in order: sound that arrives while the model loads waits for it.
let queue = Promise.resolve()
scope.onmessage = ({ data }) => {
  if (data.type === 'cancel') cancelled.add(data.session)
  queue = queue.then(async () => {
    if (data.type !== 'cancel' && cancelled.has(data.session)) return
    try {
      await handle(data)
    } catch (error) {
      cancelled.add(data.session)
      endSpeech()
      scope.postMessage({
        type: 'failed',
        session: data.session,
        message: error instanceof Error ? error.message : String(error)
      })
    }
  })
}
