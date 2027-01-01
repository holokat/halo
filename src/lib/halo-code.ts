import qrcode from 'qrcode-generator'

/** Clear squares around the code, which scanners need to find its edge. */
export const QUIET = 2
const EYE = 7

export type THaloCode = {
  size: number
  /** Dot centres, grouped by how far they are from the middle. */
  waves: { x: number; y: number }[][]
  eyes: { x: number; y: number }[]
  /** Radius of the round space left for a photo. */
  hole: number
}

/** A QR code drawn as dots, with a round space for a photo in the middle. */
export function createHaloCode(value: string, withPhoto: boolean): THaloCode {
  // With a photo in the way, a quarter of the code may be lost and it still reads.
  const qr = qrcode(0, withPhoto ? 'Q' : 'M')
  qr.addData(value)
  qr.make()

  const size = qr.getModuleCount()
  const middle = size / 2
  const hole = withPhoto ? size * 0.125 : 0
  const isEye = (row: number, col: number) =>
    (row < EYE && (col < EYE || col >= size - EYE)) || (row >= size - EYE && col < EYE)

  const waves: THaloCode['waves'] = []
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (!qr.isDark(row, col) || isEye(row, col)) continue
      const x = col + 0.5
      const y = row + 0.5
      const distance = Math.hypot(x - middle, y - middle)
      if (distance < hole + 0.6) continue
      ;(waves[Math.floor(distance / 2)] ??= []).push({ x, y })
    }
  }

  const near = EYE / 2
  const far = size - near
  return {
    size,
    hole,
    waves: waves.filter(Boolean),
    eyes: [
      { x: near, y: near },
      { x: far, y: near },
      { x: near, y: far }
    ]
  }
}
