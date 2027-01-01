export const CORE_PARTICLE_COUNT = 320
const DUST_PARTICLE_COUNT = 96
export const PARTICLE_STRIDE = 6

function createSeededRandom(seed: number) {
  let state = seed >>> 0

  return () => {
    state += 0x6d2b79f5
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

export function createParticleData() {
  const random = createSeededRandom(0x48414c4f)
  const particleCount = CORE_PARTICLE_COUNT + DUST_PARTICLE_COUNT
  const data = new Float32Array(particleCount * PARTICLE_STRIDE)

  for (let index = 0; index < particleCount; index += 1) {
    const isDust = index >= CORE_PARTICLE_COUNT
    const coreIndex = isDust ? index - CORE_PARTICLE_COUNT : index
    const segmentCount = isDust ? DUST_PARTICLE_COUNT : CORE_PARTICLE_COUNT
    const offset = index * PARTICLE_STRIDE
    const angleJitter = (random() - 0.5) * (isDust ? 0.15 : 0.035)
    const spread = isDust ? 0.16 : 0.026

    data[offset] = (coreIndex / segmentCount) * Math.PI * 2 + angleJitter
    data[offset + 1] = (random() - 0.5) * spread
    data[offset + 2] = (random() - 0.5) * (isDust ? 0.13 : 0.026)
    data[offset + 3] = random()
    data[offset + 4] = random()
    data[offset + 5] = isDust ? 1 : 0
  }

  return data
}
