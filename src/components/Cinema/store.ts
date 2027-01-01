import { TImetaInfo } from '@/types'
import { Event } from 'nostr-tools'
import { useSyncExternalStore } from 'react'

/** A set of photos that belong together, usually everything in one note. */
export type TCinemaPhoto = TImetaInfo & { video?: boolean; caption?: string; link?: string }
export type TReel = { photos: TCinemaPhoto[]; event?: Event }
export type TShowing = { reel: TReel; index: number; from?: HTMLElement | null } | null

let showing: TShowing = null
const listeners = new Set<() => void>()
const reels = new WeakMap<Element, TReel>()

const set = (next: TShowing) => {
  showing = next
  listeners.forEach((listener) => listener())
}

export const openCinema = (reel: TReel, index = 0, from?: HTMLElement | null) =>
  set({ reel, index, from })
export const closeCinema = () => set(null)

export function useCinemaShowing() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => showing
  )
}

/** Photo sets on the page tell Cinema about themselves, so it can carry on to the next note. */
export function rememberReel(element: Element | null, reel: TReel | null) {
  if (!element) return
  if (reel) reels.set(element, reel)
  else reels.delete(element)
}

export function reelsOnPage(): TReel[] {
  const found: TReel[] = []
  const seen = new Set<string>()
  const pages = Array.from(document.querySelectorAll('.q-page')).filter(
    (page) => page.getClientRects().length
  )
  for (const page of pages) {
    for (const element of page.querySelectorAll('[data-reel]')) {
      const reel = reels.get(element)
      if (!reel) continue
      const key = reel.event?.id ?? reel.photos.map((photo) => photo.url).join()
      if (seen.has(key)) continue
      seen.add(key)
      found.push(reel)
    }
  }
  return found
}
