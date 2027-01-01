/* This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at
 * https://mozilla.org/MPL/2.0/. See NOTICE.txt for where it comes from.
 *
 * Runs the Bergamot translator. Words come in and translated words go out; nothing is sent
 * anywhere. Only the language models are downloaded, once, checked, and kept for next time. */
'use strict'

var Module = {}
self.Module = Module

const CACHE = 'halo-translate-1'
/** Each model takes about 100 MB of memory once it is open. */
const MAX_OPEN = /Mobi|Android|iPhone|iPad/.test(navigator.userAgent) ? 2 : 3
const FALLBACKS = {
  int8_prepare_a: 'int8PrepareAFallback',
  int8_prepare_b: 'int8PrepareBFallback',
  int8_prepare_b_from_transposed: 'int8PrepareBFromTransposedFallback',
  int8_prepare_b_from_quantized_transposed: 'int8PrepareBFromQuantizedTransposedFallback',
  int8_prepare_bias: 'int8PrepareBiasFallback',
  int8_multiply_and_add_bias: 'int8MultiplyAndAddBiasFallback',
  int8_select_columns_of_b: 'int8SelectColumnsOfBFallback'
}

let starting
let service
/** The one used longest ago comes first. */
const open = new Map()

async function start() {
  const wasm = fetch('bergamot-translator-worker.wasm')
  await new Promise((resolve, reject) => {
    Module.instantiateWasm = (info, accept) => {
      const gemm = {}
      for (const [name, target] of Object.entries(FALLBACKS)) {
        gemm[name] = (...args) => Module.asm[target](...args)
      }
      wasm
        .then(async (response) => {
          if (!response.ok) throw new Error(`The translator did not arrive: ${response.status}`)
          const bytes = await response.arrayBuffer()
          return WebAssembly.instantiate(bytes, { ...info, wasm_gemm: gemm })
        })
        .then(({ instance }) => accept(instance))
        .catch(reject)
      return {}
    }
    Module.onRuntimeInitialized = resolve
    Module.onAbort = (what) => reject(new Error(`The translator stopped: ${what}`))
    importScripts('bergamot-translator-worker.js')
  })
  service = new Module.BlockingService({ cacheSize: 0 })
}

async function openCache() {
  try {
    return await caches.open(CACHE)
  } catch {
    // Some private windows have no storage. It is fetched again next time.
    return undefined
  }
}

async function fingerprint(bytes) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function getFile(base, pair, [name, size, hash], onBytes) {
  const url = `${base}${pair}/${name}`
  const cache = await openCache()
  const kept = await cache?.match(url).catch(() => undefined)
  if (kept) {
    onBytes(size)
    return kept.arrayBuffer()
  }
  const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!response.ok || !response.body) throw new Error(`${name}: ${response.status}`)
  const bytes = new Uint8Array(size)
  const reader = response.body.getReader()
  let length = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (length + value.length > size) throw new Error(`${name} is not the expected file`)
    bytes.set(value, length)
    length += value.length
    onBytes(value.length)
  }
  if (length !== size || (await fingerprint(bytes)) !== hash) {
    throw new Error(`${name} is not the expected file`)
  }
  await cache?.put(url, new Response(bytes)).catch(() => undefined)
  return bytes.buffer
}

function aligned(buffer, alignment) {
  const memory = new Module.AlignedMemory(buffer.byteLength, alignment)
  memory.getByteArrayView().set(new Int8Array(buffer))
  return memory
}

async function getModel({ pair, files }, base, onBytes) {
  const ready = open.get(pair)
  if (ready) {
    open.delete(pair)
    open.set(pair, ready)
    return ready
  }
  const [model, lex, ...words] = await Promise.all(
    files.map((file) => getFile(base, pair, file, onBytes))
  )
  while (open.size >= MAX_OPEN) {
    const [oldest, old] = open.entries().next().value
    open.delete(oldest)
    old.delete()
  }
  const vocabs = new Module.AlignedMemoryList()
  words.forEach((buffer) => vocabs.push_back(aligned(buffer, 64)))
  const config = {
    'beam-size': 1,
    normalize: 1.0,
    'word-penalty': 0,
    'cpu-threads': 0,
    'gemm-precision': files[0][0].endsWith('intgemm8.bin') ? 'int8shiftAll' : 'int8shiftAlphaAll',
    'skip-cost': true,
    alignment: 'soft',
    quiet: true,
    'quiet-translation': true,
    'max-length-break': 128,
    'mini-batch-words': 1024,
    workspace: 128,
    'max-length-factor': 2.0
  }
  const yaml = Object.entries(config)
    .map(([key, value]) => `${key}: ${value}\n`)
    .join('')
  const made = new Module.TranslationModel(yaml, aligned(model, 256), aligned(lex, 64), vocabs, null)
  open.set(pair, made)
  return made
}

async function prepare({ id, base, route }) {
  starting = starting || start()
  const total = route.reduce((sum, { files }) => sum + files.reduce((s, f) => s + f[1], 0), 0)
  let received = 0
  let told = 0
  const onBytes = (count) => {
    received += count
    if (received < total && Date.now() - told < 80) return
    told = Date.now()
    self.postMessage({ id, progress: received / total })
  }
  await starting
  const models = []
  for (const step of route) models.push(await getModel(step, base, onBytes))
  return models
}

async function translate(request) {
  const models = await prepare(request)
  const input = new Module.VectorString()
  const options = new Module.VectorResponseOptions()
  for (const text of request.texts) {
    input.push_back(text)
    options.push_back({ alignment: false, html: false, qualityScores: false })
  }
  const answers =
    models.length > 1
      ? service.translateViaPivoting(models[0], models[1], input, options)
      : service.translate(models[0], input, options)
  const texts = request.texts.map((_, index) => answers.get(index).getTranslatedText())
  input.delete()
  options.delete()
  answers.delete()
  return texts
}

/** One thing at a time: opening a model must not put away one that is in use. */
let queue = Promise.resolve()
self.onmessage = ({ data }) => {
  queue = queue.then(() =>
    translate(data).then(
      (texts) => self.postMessage({ id: data.id, texts }),
      (error) => self.postMessage({ id: data.id, error: String((error && error.message) || error) })
    )
  )
}
