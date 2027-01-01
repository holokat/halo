// Makes the favicons, app icons and link preview from the logo's shapes:
// npx tsx scripts/generate-brand.ts (sharp comes with Wrangler)
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { HALO_MARK, HALO_WORD } from '../src/components/HaloMark/artwork'

const out = fileURLToPath(new URL('../public/', import.meta.url))
const PAGE = '#191919'
const INK = '#f1f1ef'

const round = (n: number) => Number(n.toFixed(2))
const ring = (x: number, y: number, radius: number, weight: number, colour: string) =>
  `<circle cx="${round(x)}" cy="${round(y)}" r="${round(radius)}" fill="none" stroke="${colour}" stroke-width="${round(weight)}"/>`
const svg = (width: number, height: number, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${body}</svg>\n`
const render = (source: string, width: number) =>
  sharp(Buffer.from(source), { density: 288 }).resize(width).png({ compressionLevel: 9 })

/** The h on its tile. `fill` is how much of the tile it takes up. */
function icon({ fill, corner }: { fill: number; corner: number }) {
  const { size, letter, ring: halo } = HALO_MARK
  const shift = (size * (1 - fill)) / 2
  return svg(
    size,
    size,
    `<rect width="${size}" height="${size}" rx="${corner * size}" fill="${PAGE}"/>` +
      `<g transform="translate(${shift} ${shift}) scale(${fill})"><path fill="${INK}" d="${letter}"/>` +
      `${ring(halo.x, halo.y, halo.radius, halo.weight, INK)}</g>`
  )
}

// The smallest tab icon is drawn on its own 16 pixels, so its edges stay sharp.
const tiny = svg(
  16,
  16,
  `<rect width="16" height="16" rx="3.5" fill="${PAGE}"/>` +
    `<path fill="${INK}" d="M3 2h2v6.3C5.6 7.5 6.4 7 7.4 7 9.1 7 10 8.1 10 10v4H8v-3.6C8 9.3 7.6 8.7 6.7 8.7 5.6 8.7 5 9.5 5 10.6V14H3z"/>` +
    ring(11.5, 4.5, 2, 1.2, INK)
)

// Browser tabs: a rounded tile, with the letter as large as it can go.
const sizes = [16, 32, 48, 64, 96]
writeFileSync(`${out}halo-favicon.svg`, icon({ fill: 0.76, corner: 0.22 }))
for (const size of sizes) {
  const source = size === 16 ? tiny : icon({ fill: size < 48 ? 0.86 : 0.76, corner: 0.22 })
  await render(source, size).toFile(`${out}favicon-${size}x${size}.png`)
}

// An ICO file is a small directory in front of the same PNGs.
const frames = sizes.map((size) => readFileSync(`${out}favicon-${size}x${size}.png`))
const directory = Buffer.alloc(6 + sizes.length * 16)
directory.writeUInt16LE(1, 2)
directory.writeUInt16LE(sizes.length, 4)
let offset = directory.length
sizes.forEach((size, index) => {
  const entry = 6 + index * 16
  directory[entry] = size
  directory[entry + 1] = size
  directory.writeUInt16LE(1, entry + 4)
  directory.writeUInt16LE(32, entry + 6)
  directory.writeUInt32LE(frames[index].length, entry + 8)
  directory.writeUInt32LE(offset, entry + 12)
  offset += frames[index].length
})
writeFileSync(`${out}favicon.ico`, Buffer.concat([directory, ...frames]))

// Home screens: phones cut their own shape, so the tile is square and the letter stays clear
// of the edges.
const appIcon = icon({ fill: 0.6, corner: 0 })
await render(appIcon, 180).toFile(`${out}apple-touch-icon.png`)
await render(appIcon, 192).toFile(`${out}pwa-192x192.png`)
await render(appIcon, 512).toFile(`${out}pwa-512x512.png`)
await render(appIcon, 1024).toFile(`${out}halo-app-icon.png`)

// Link preview: the o leaves the word and rises until it is the halo. Solid steps, no blending.
const steps = ['#2f1f1c', '#4a2822', '#6b342b', '#8f4335', '#b65241', '#db6350', '#ff6d57', INK]
const em = 0.575
const left = 50
const base = 560
const word = `<path fill="${INK}" transform="translate(${left} ${base - 720 * em}) scale(${em})" d="${HALO_WORD.letters}"/>`
const from = { x: left + 1630 * em, y: base - 267 * em, radius: 228 * em, weight: 110 * em }
const to = { x: left + 1610 * em, y: 170, radius: 148 * em, weight: 94 * em }
const between = (a: number, b: number, t: number) => a + (b - a) * t
const trail = steps
  .map((colour, index) => {
    const t = index / (steps.length - 1)
    return ring(
      between(from.x, to.x, t),
      between(from.y, to.y, t),
      between(from.radius, to.radius, t),
      between(from.weight, to.weight, t),
      colour
    )
  })
  .join('')
const card = svg(1200, 630, `<rect width="1200" height="630" fill="${PAGE}"/>${word}${trail}`)
await sharp(Buffer.from(card), { density: 288 })
  .resize(1200, 630)
  .png({ compressionLevel: 9, palette: true, colours: 128 })
  .toFile(`${out}og/halo-home-v2.png`)
