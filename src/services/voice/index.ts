import { openMicrophone } from './microphone'
import { getVoiceModel } from './models'
import type { TVoiceReply, TVoiceRequest } from './protocol'
import { joinWords, type TSpoken } from './words'

/** The model takes about 100 MB of memory, so it is let go when nobody has spoken for a while. */
const REST_MS = 3 * 60 * 1000

export type TVoiceListener = {
  /** Words that are settled. */
  onWords: (spoken: TSpoken) => void
  /** Words still being heard. Each call replaces the last. */
  onOpenWords: (spoken: TSpoken) => void
  /** How much of the model has arrived, until it is ready. */
  onProgress: (progress: number) => void
  onReady: () => void
  /** How loud it is, from 0 to 1. */
  onLevel: (level: number) => void
  onDone: () => void
  onFailed: (reason: 'blocked' | 'no-microphone' | 'unavailable') => void
}

export const canUseVoice = () =>
  typeof AudioWorkletNode !== 'undefined' &&
  typeof DecompressionStream !== 'undefined' &&
  !!navigator.mediaDevices?.getUserMedia

let worker: Worker | undefined
let resting: ReturnType<typeof setTimeout> | undefined
let sessions = 0
let active: { id: number; listener: TVoiceListener; cancel: () => void } | undefined

const send = (request: TVoiceRequest, transfer: Transferable[] = []) =>
  worker?.postMessage(request, transfer)

function letGo() {
  worker?.terminate()
  worker = undefined
}

function finish(id: number) {
  if (active?.id !== id) return
  active = undefined
  clearTimeout(resting)
  resting = setTimeout(letGo, REST_MS)
}

function wake() {
  clearTimeout(resting)
  if (worker) return
  worker = new Worker(new URL('./voice.worker.ts', import.meta.url), { type: 'module' })
  const fail = () => {
    const current = active
    letGo()
    if (!current) return
    current.cancel()
    current.listener.onFailed('unavailable')
  }
  worker.onerror = fail
  worker.onmessage = ({ data }: MessageEvent<TVoiceReply>) => {
    if (data.session !== active?.id) return
    const { listener } = active
    if (data.type === 'progress') listener.onProgress(data.progress)
    else if (data.type === 'ready') listener.onReady()
    else if (data.type === 'final') listener.onWords(joinWords(data.words))
    else if (data.type === 'open') listener.onOpenWords(joinWords(data.words))
    else if (data.type === 'stopped') {
      finish(data.session)
      listener.onDone()
    } else if (data.type === 'failed') {
      console.error('Voice failed:', data.message)
      fail()
    }
  }
}

/** Starts listening. Only one thing in Halo listens at a time. */
export function startVoice(language: string, listener: TVoiceListener) {
  active?.cancel()
  const id = ++sessions
  let close: (() => void) | undefined
  let stopped = false

  const closeMicrophone = () => {
    stopped = true
    close?.()
    close = undefined
  }
  const cancel = () => {
    closeMicrophone()
    send({ type: 'cancel', session: id })
    finish(id)
  }
  const stop = () => {
    if (stopped) return
    if (!close) {
      cancel()
      listener.onDone()
      return
    }
    closeMicrophone()
    send({ type: 'stop', session: id })
  }

  active = { id, listener, cancel }
  openMicrophone((samples) => {
    if (stopped || !close) return
    let sum = 0
    for (const sample of samples) sum += sample * sample
    listener.onLevel(Math.min(1, Math.sqrt(sum / samples.length) * 7))
    send({ type: 'audio', session: id, samples }, [samples.buffer])
  }, stop).then(
    (closeIt) => {
      if (stopped) return closeIt()
      close = closeIt
      // Only now, so that saying no to the microphone never costs a download. Sound is kept while
      // the model arrives, so nobody has to wait to speak.
      wake()
      send({ type: 'start', session: id, model: getVoiceModel(language) })
    },
    (error) => {
      if (active?.id !== id) return
      cancel()
      const name = (error as Error)?.name
      console.error('Microphone failed:', error)
      listener.onFailed(
        name === 'NotAllowedError' || name === 'SecurityError'
          ? 'blocked'
          : name === 'NotFoundError' || name === 'NotReadableError'
            ? 'no-microphone'
            : 'unavailable'
      )
    }
  )
  return { stop, cancel }
}
