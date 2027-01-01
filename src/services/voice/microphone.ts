/** The model listens at this rate, whatever the microphone runs at. */
const RATE = 16000
const PIECE = RATE * 0.04

/**
 * Runs on the audio thread: averages neighbouring samples, so high sounds don't fold into speech,
 * then reads between them at 16 kHz and sends 40 ms at a time.
 */
const LISTENER = `
registerProcessor('halo-listener', class extends AudioWorkletProcessor {
  constructor() {
    super()
    this.step = sampleRate / ${RATE}
    this.at = 0
    this.lastRaw = 0
    this.lastSmooth = 0
    this.out = []
  }
  process([input]) {
    const raw = input[0]
    if (!raw) return true
    const count = raw.length
    const smooth = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      const before = i ? raw[i - 1] : this.lastRaw
      const after = i + 1 < count ? raw[i + 1] : raw[i]
      smooth[i] = this.step >= 2 ? (before + raw[i] + after) / 3 : raw[i]
    }
    while (this.at < count - 1) {
      const whole = Math.floor(this.at)
      const from = whole < 0 ? this.lastSmooth : smooth[whole]
      this.out.push(from + (smooth[whole + 1] - from) * (this.at - whole))
      this.at += this.step
    }
    this.at -= count
    this.lastRaw = raw[count - 1]
    this.lastSmooth = smooth[count - 1]
    if (this.out.length >= ${PIECE}) {
      const piece = Float32Array.from(this.out)
      this.out = []
      this.port.postMessage(piece, [piece.buffer])
    }
    return true
  }
})`

/** Call from a tap or key press: browsers only start sound from one. Returns how to stop. */
export async function openMicrophone(
  onSamples: (samples: Float32Array) => void,
  onEnded: () => void
) {
  const context = new AudioContext()
  let stream: MediaStream | undefined
  const close = () => {
    stream?.getTracks().forEach((track) => track.stop())
    if (context.state !== 'closed') void context.close()
  }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const source = URL.createObjectURL(new Blob([LISTENER], { type: 'text/javascript' }))
    try {
      await context.audioWorklet.addModule(source)
    } finally {
      URL.revokeObjectURL(source)
    }
    const listener = new AudioWorkletNode(context, 'halo-listener', { numberOfOutputs: 0 })
    listener.port.onmessage = ({ data }) => onSamples(data)
    context.createMediaStreamSource(stream).connect(listener)
    stream.getAudioTracks()[0]?.addEventListener('ended', onEnded)
    if (context.state === 'suspended') await context.resume()
    return close
  } catch (error) {
    close()
    throw error
  }
}
