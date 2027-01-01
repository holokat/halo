import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  CORE_PARTICLE_COUNT,
  createParticleData,
  PARTICLE_STRIDE
} from '../src/components/HaloMark/particles'

// Use the header's seeded particles and resting 3D pose. Small exports have
// heavier particles and less dust so the halo survives a 16px browser tab.
const root = fileURLToPath(new URL('../', import.meta.url))
const work = `${root}work/favicons`
mkdirSync(work, { recursive: true })
const particles = createParticleData()

function renderHalo(size: number) {
  const circles: { depth: number; svg: string }[] = []
  const tilt = 1.02
  const rotation = -0.19

  for (let offset = 0; offset < particles.length; offset += PARTICLE_STRIDE) {
    const isDust = offset / PARTICLE_STRIDE >= CORE_PARTICLE_COUNT
    if (isDust && size < 32) continue

    const angle = particles[offset]
    const radius = 0.7 + particles[offset + 1]
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    const z = particles[offset + 2]
    const tiltedY = Math.cos(tilt) * y - Math.sin(tilt) * z
    const depth = Math.sin(tilt) * y + Math.cos(tilt) * z
    const turnedX = Math.cos(rotation) * x - Math.sin(rotation) * tiltedY
    const turnedY = Math.sin(rotation) * x + Math.cos(rotation) * tiltedY
    const perspective = 3.1 / (3.1 - depth)
    const cx = size * (0.5 + turnedX * perspective * 0.6)
    // The perspective shifts the rear arc upward; optically recenter the ring.
    const cy = size * (0.525 - turnedY * perspective * 0.6)
    const weight = particles[offset + 3]
    const dotRadius = Math.max(size < 32 ? 0.52 : 0.55, (size * (1 + weight * 0.48)) / 96)
    const opacity = isDust ? 0.28 : 0.72 + ((depth + 0.65) / 1.3) * 0.26
    circles.push({
      depth,
      svg: `<circle cx="${cx.toFixed(3)}" cy="${cy.toFixed(3)}" r="${dotRadius.toFixed(3)}" opacity="${opacity.toFixed(3)}"/>`
    })
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" rx="${size * 0.22}" fill="#171717"/><g fill="#fafafa">${circles
    .sort((a, b) => a.depth - b.depth)
    .map((circle) => circle.svg)
    .join('')}</g></svg>\n`
}

writeFileSync(`${root}public/halo-favicon.svg`, renderHalo(64))
for (const size of [16, 32, 48, 64, 96]) {
  const source = `${work}/halo-${size}.svg`
  writeFileSync(source, renderHalo(size))
  execFileSync('magick', [
    '-background',
    'none',
    '-density',
    '384',
    source,
    '-resize',
    `${size}x${size}`,
    '-strip',
    `PNG32:${root}public/favicon-${size}x${size}.png`
  ])
}

// Store the lossless PNG frames in a real ICO container without duplicating
// uncompressed bitmaps. Include the dedicated 16px artwork for older browsers.
const sizes = [16, 32, 48, 64, 96]
const frames = sizes.map((size) => readFileSync(`${root}public/favicon-${size}x${size}.png`))
const directory = Buffer.alloc(6 + sizes.length * 16)
directory.writeUInt16LE(1, 2)
directory.writeUInt16LE(sizes.length, 4)
let frameOffset = directory.length
sizes.forEach((size, index) => {
  const entry = 6 + index * 16
  directory[entry] = size
  directory[entry + 1] = size
  directory.writeUInt16LE(1, entry + 4)
  directory.writeUInt16LE(32, entry + 6)
  directory.writeUInt32LE(frames[index].length, entry + 8)
  directory.writeUInt32LE(frameOffset, entry + 12)
  frameOffset += frames[index].length
})
writeFileSync(`${root}public/favicon.ico`, Buffer.concat([directory, ...frames]))
console.log('Generated particle halo favicons (SVG, PNG, and multi-resolution ICO).')
