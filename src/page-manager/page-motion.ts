import { EASE_OUT, isCalm } from '@/lib/joy'
import { RefObject, useEffect, useRef } from 'react'

/**
 * Moving between places. Sideways between the places in the bar, and deeper into a note or a
 * person. What you pressed comes along: a face grows into that person's photo, and a note glides
 * to its own page. Going back returns it.
 */
const PLACES = ['following', 'trending', 'bookmarks', 'home', 'lists', 'explore', 'notifications']
const ROWS = '.qn, .q-item, .q-news, .s-entry, .s-section'
const MAX_ROWS = 9
/** Lists fill in after their page opens; rows that arrive in this time still get their entrance. */
const LATE_ROWS_MS = 1600
/** The old page is nearly gone before the new words appear, so they are never read together. */
const START_MS = 80
const PRESS_LASTS_MS = 2500

type TSource = { element: HTMLElement; rect: DOMRect }
type TPress = { at: number; faces: Map<string, TSource>; note?: TSource & { id: string } }
type TLanding = { element: HTMLElement; source: HTMLElement; rect?: DOMRect }

let press: TPress | undefined
const landings = new Map<string, TLanding>()

const isVisible = (rect: DOMRect) =>
  rect.width > 0 && rect.bottom > 0 && rect.top < window.innerHeight

function rememberPress(event: Event) {
  landings.forEach((landing) => {
    if (landing.element.isConnected) landing.rect = landing.element.getBoundingClientRect()
  })
  const target = event.target
  if (event.type !== 'click' || !(target instanceof Element)) return

  const row = target.closest<HTMLElement>(
    '[data-note], .q-item, .q-news, [data-card-of], li, .s-entry, .s-nav button'
  )
  const faces = new Map<string, TSource>()
  row?.querySelectorAll<HTMLElement>('[data-face]').forEach((element) => {
    const rect = element.getBoundingClientRect()
    if (isVisible(rect) && !faces.has(element.dataset.face!)) {
      faces.set(element.dataset.face!, { element, rect })
    }
  })
  const note = target.closest<HTMLElement>('[data-note]')
  press = {
    at: Date.now(),
    faces,
    note: note
      ? { id: note.dataset.note!, element: note, rect: note.getBoundingClientRect() }
      : undefined
  }
}

/** Plays an element from where something else was to where it is now. */
function travel(element: HTMLElement, from: DOMRect, { resize }: { resize: boolean }) {
  const to = element.getBoundingClientRect()
  if (!to.width || !from.width) return
  const scale = resize ? from.width / to.width : 1
  element.animate(
    [
      {
        transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scale})`,
        transformOrigin: '0 0'
      },
      { transform: 'none', transformOrigin: '0 0' }
    ],
    { duration: 620, easing: EASE_OUT }
  )
}

/** Lands what was pressed on the page that just opened. Says whether there was anything to land. */
function land(page: HTMLElement, key: string) {
  if (!press || Date.now() - press.at > PRESS_LASTS_MS) return undefined

  const photo = page.querySelector<HTMLElement>('[data-land-face]')
  const face = photo && press.faces.get(photo.dataset.landFace!)
  if (photo && face) {
    press = undefined
    landings.set(key, { element: photo, source: face.element })
    travel(photo, face.rect, { resize: true })
    return photo
  }

  const note = page.querySelector<HTMLElement>('[data-note][data-page-note]')
  if (note && press.note && note.dataset.note === press.note.id) {
    const { element, rect } = press.note
    press = undefined
    landings.set(key, { element: note, source: element })
    travel(note, rect, { resize: false })
    return note
  }
}

function enter(page: HTMLElement, key: string, x: number, y: number) {
  const seen = new WeakSet<Element>()
  let order = 0
  let landed = land(page, key)
  const rise = (element: Element, delay: number) =>
    element.animate(
      [
        { opacity: 0, transform: `translate(${x}px, ${y}px)` },
        { opacity: 1, transform: 'none' }
      ],
      { duration: 640, easing: EASE_OUT, delay, fill: 'backwards' }
    )
  const showRows = () => {
    landed ??= land(page, key)
    page.querySelectorAll(ROWS).forEach((row) => {
      if (seen.has(row) || row.parentElement?.closest(ROWS)) return
      seen.add(row)
      if (row === landed || order >= MAX_ROWS || !isVisible(row.getBoundingClientRect())) return
      rise(row, START_MS + order++ * 42)
    })
  }

  showRows()
  const head = page.querySelector('.q-pagehead .q-row')
  if (head) rise(head, START_MS + 30)
  if (!order && !landed) {
    const main = page.querySelector('main')
    if (main) rise(main, START_MS)
  }

  const observer = new MutationObserver(showRows)
  observer.observe(page, { childList: true, subtree: true })
  const timer = setTimeout(() => observer.disconnect(), LATE_ROWS_MS)
  return () => {
    clearTimeout(timer)
    observer.disconnect()
  }
}

/** The page being left drifts away underneath the new one. It is hidden again straight after. */
function leave(page: HTMLElement, x: number, y: number, isShown: () => boolean) {
  page.dataset.leaving = 'true'
  page.style.display = 'block'
  const animation = page.animate(
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: `translate(${x}px, ${y}px)` }
    ],
    { duration: 130, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)' }
  )
  void animation.finished
    .catch(() => undefined)
    .then(() => {
      delete page.dataset.leaving
      if (!isShown()) page.style.display = 'none'
    })
  return () => animation.cancel()
}

export function usePageMotion(
  pages: RefObject<HTMLDivElement>,
  /** Which page is shown, where it is in the bar, and how deep. */
  { page, place, depth }: { page: string; place: string; depth: number },
  canOverlap: boolean
) {
  const last = useRef({ page, place, depth })
  const shown = useRef(page)
  shown.current = page

  useEffect(() => {
    document.addEventListener('click', rememberPress, true)
    window.addEventListener('popstate', rememberPress, true)
    return () => {
      document.removeEventListener('click', rememberPress, true)
      window.removeEventListener('popstate', rememberPress, true)
    }
  }, [])

  useEffect(() => {
    const from = last.current
    last.current = { page, place, depth }
    if (isCalm() || (from.page === page && from.place === place)) return

    const find = (key: string) =>
      pages.current?.querySelector<HTMLElement>(`:scope > [data-page="${key}"]`)
    const opening = find(page)
    if (!opening) return

    const isBack = depth < from.depth
    const isDeeper = depth > from.depth
    const side = Math.sign(PLACES.indexOf(place) - PLACES.indexOf(from.place))
    const isRtl = document.documentElement.dir === 'rtl'
    const x = isBack || isDeeper ? 0 : side * (isRtl ? -44 : 44)
    const y = isDeeper ? 34 : isBack ? -18 : 0

    const closing = from.page !== page && canOverlap ? find(from.page) : null
    const stopLeaving =
      closing && leave(closing, -x * 0.6, -y * 0.5, () => shown.current === from.page)
    const stopEntering = enter(opening, page, x, y)

    if (isBack) {
      const landing = landings.get(from.page)
      landings.delete(from.page)
      if (landing?.rect && landing.source.isConnected) {
        travel(landing.source, landing.rect, { resize: !landing.element.dataset.note })
      }
    }
    return () => {
      stopLeaving?.()
      stopEntering()
    }
  }, [pages, page, place, depth, canOverlap])
}
