import { useSyncExternalStore } from 'react'

/**
 * The reading light: the note nearest your eye line is lit and the rest wait.
 * It is kept outside React because it changes on every scroll.
 */
let lit: HTMLElement | null = null
let held = 0
const listeners = new Set<() => void>()

const isPhone = () => window.innerWidth <= 768

export function visibleNotes(): HTMLElement[] {
  const pages = document.querySelectorAll<HTMLElement>('.q-page')
  for (const page of pages) {
    if (page.offsetParent !== null || page.getClientRects().length) {
      return Array.from(page.querySelectorAll<HTMLElement>('.qn'))
    }
  }
  return []
}

export function light(note: HTMLElement | null) {
  if (note === lit) return
  lit?.removeAttribute('data-lit')
  lit = note
  lit?.setAttribute('data-lit', '')
  listeners.forEach((listener) => listener())
}

export function pickLight() {
  if (performance.now() < held && lit?.isConnected) return
  const line = window.innerHeight * 0.36
  let best: HTMLElement | null = null
  let distance = Infinity
  for (const note of visibleNotes()) {
    const rect = note.getBoundingClientRect()
    if (!rect.height) continue
    const d = rect.top > line ? rect.top - line : rect.bottom < line ? line - rect.bottom : 0
    if (d < distance) {
      distance = d
      best = note
    }
    if (rect.top > window.innerHeight) break
  }
  light(best)
}

export function stepLight(direction: 1 | -1) {
  const notes = visibleNotes()
  if (!notes.length) return
  const index = lit ? notes.indexOf(lit) : -1
  const next = notes[Math.min(notes.length - 1, Math.max(0, index + direction))]
  if (!next) return
  light(next)
  held = performance.now() + 700
  const scroller = next.closest<HTMLElement>('.q-scroll')
  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  const offset = Math.min(150, window.innerHeight * 0.18)
  ;(scroller ?? window).scrollBy({ top: next.getBoundingClientRect().top - offset, behavior })
}

export const litNote = () => lit

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** The time the lit note was written, in seconds, or null when nothing is lit. */
export function useLitTime() {
  return useSyncExternalStore(subscribe, () => {
    const at = lit?.dataset.at
    return at && !isPhone() ? Number(at) : null
  })
}
