/**
 * Small moments of delight, all made from one shape: the ring in the logo.
 * They decorate something that has already happened, so nothing ever waits for them.
 */
const OUT = 'cubic-bezier(0.16, 1, 0.3, 1)'
const SPRING = 'cubic-bezier(0.34, 1.56, 0.64, 1)'
const ACCENT = 'hsl(var(--primary))'

type TPoint = { x: number; y: number }

export const isCalm = () =>
  typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches

function centreOf(from: Element | TPoint): TPoint {
  if (!(from instanceof Element)) return from
  const box = from.getBoundingClientRect()
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 }
}

function addRing({ x, y }: TPoint, size: number, weight: number, color: string) {
  const ring = document.createElement('i')
  ring.className = 'j-ring'
  ring.setAttribute('aria-hidden', 'true')
  ring.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;border:${weight}px solid ${color}`
  document.body.appendChild(ring)
  return ring
}

function play(ring: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions) {
  const animation = ring.animate(frames, { fill: 'both', ...options })
  return animation.finished.catch(() => undefined).finally(() => ring.remove())
}

/** One ring opening out from something, like a drop in water. */
export function ripple(from: Element | TPoint, { size = 58, color = ACCENT, delay = 0 } = {}) {
  if (isCalm()) return
  void play(
    addRing(centreOf(from), size, 5, color),
    [
      { transform: 'scale(0.2)', opacity: 1 },
      { transform: 'scale(1)', opacity: 0, borderWidth: '0.5px' }
    ],
    { duration: 620, easing: OUT, delay }
  )
}

/** A handful of little halos thrown upwards. */
export function scatter(from: Element | TPoint, count = 6) {
  if (isCalm()) return
  const centre = centreOf(from)
  for (let i = 0; i < Math.min(count, 14); i++) {
    const angle = -Math.PI / 2 + (i / Math.max(1, count - 1) - 0.5) * 2.5
    const reach = 26 + ((i * 7) % 5) * 6
    const x = Math.cos(angle) * reach
    const y = Math.sin(angle) * reach
    void play(
      addRing(centre, 7 + (i % 3) * 2, 2, ACCENT),
      [
        { transform: 'scale(0.3)', opacity: 1, easing: OUT },
        { transform: `translate(${x}px, ${y}px) scale(1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${x * 1.15}px, ${y + 16}px) scale(0.5)`, opacity: 0 }
      ],
      { duration: 640 + (i % 3) * 90 }
    )
  }
}

/** A quick squash and stretch, for the thing that was just pressed. */
export function pop(element: Element | null | undefined, amount = 1.35) {
  if (!element || isCalm()) return
  element.animate(
    [
      { transform: 'scale(0.7)' },
      { transform: `scale(${amount})`, offset: 0.4 },
      { transform: 'scale(0.94)', offset: 0.7 },
      { transform: 'none' }
    ],
    { duration: 420, easing: 'ease-out' }
  )
}

/** A ring that travels in an arc and lands on something. */
export async function sendRing(
  from: Element | TPoint,
  to: Element | null | undefined,
  { size = 26, endSize = 10 } = {}
) {
  // Something off the screen, or hidden, is nowhere to land.
  const box = to?.getBoundingClientRect()
  if (!to || !box?.width || box.bottom < 0 || isCalm()) return false

  const start = centreOf(from)
  const end = centreOf(to)
  const lift = Math.min(160, 40 + Math.hypot(end.x - start.x, end.y - start.y) * 0.16)
  const bend = { x: (start.x + end.x) / 2, y: Math.min(start.y, end.y) - lift }
  const frames = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16
    const u = 1 - t
    const x = u * u * start.x + 2 * u * t * bend.x + t * t * end.x - start.x
    const y = u * u * start.y + 2 * u * t * bend.y + t * t * end.y - start.y
    return { transform: `translate(${x}px, ${y}px) scale(${1 + (endSize / size - 1) * t})` }
  })
  await play(addRing(start, size, size * 0.18, ACCENT), frames, {
    duration: 620,
    easing: 'cubic-bezier(0.45, 0, 0.3, 1)'
  })
  return true
}

const HOP = 'halo:hop'

/** The logo's halo jumps: something good happened. */
export const hopHalo = () => window.dispatchEvent(new Event(HOP))

export function onHaloHop(listener: () => void) {
  window.addEventListener(HOP, listener)
  return () => window.removeEventListener(HOP, listener)
}

const findPlace = (place: string) =>
  Array.from(document.querySelectorAll(`[data-place="${place}"] svg`)).find(
    (icon) => icon.getBoundingClientRect().width > 0
  )

/** Your note leaves as a ring, and becomes the logo's halo, or waits at the clock until its time. */
export async function celebratePost(from: Element | TPoint | null | undefined, to?: 'scheduled') {
  if (to) {
    // The first waiting note brings the clock with it.
    await new Promise((resolve) => setTimeout(resolve, 60))
    const clock = findPlace(to)
    if (from && clock) await sendRing(from, clock, { size: 46, endSize: 14 })
    if (clock) pop(clock)
    return
  }
  const logo = Array.from(document.querySelectorAll('.logo-ring')).find(
    (ring) => ring.getBoundingClientRect().width > 0
  )
  if (from && logo) await sendRing(from, logo, { size: 46, endSize: 11 })
  hopHalo()
}

/** The saved note drops into Saved. */
export async function celebrateSave(from: Element) {
  const saved = findPlace('bookmarks')
  if (await sendRing(from, saved, { size: 20, endSize: 12 })) pop(saved)
  // The bar hides while you read, and then there is nowhere to fly to.
  else ripple(from)
}

const REFRESH = 'halo:refresh'

/** Asks whatever list is on the screen for the latest. */
export const askForLatest = () => window.dispatchEvent(new Event(REFRESH))

export function onAskedForLatest(listener: () => void) {
  window.addEventListener(REFRESH, listener)
  return () => window.removeEventListener(REFRESH, listener)
}

export { haloColor } from './halo-color'
export { OUT as EASE_OUT, SPRING as EASE_SPRING }
