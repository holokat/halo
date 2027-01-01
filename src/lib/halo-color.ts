/** Oranges fade into brown on a dark page, so nobody gets one. */
const ORANGE = { from: 16, to: 66 }

/** Everybody's halo has a colour of its own, from their key, so it is the same for everyone. */
export const haloHue = (pubkey: string) => {
  const place = parseInt(pubkey.slice(0, 6), 16) % (360 - ORANGE.to + ORANGE.from) || 0
  return place < ORANGE.from ? place : place + ORANGE.to - ORANGE.from
}

export const haloColor = (pubkey: string) => `hsl(${haloHue(pubkey)} 74% 64%)`
