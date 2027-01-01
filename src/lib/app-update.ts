import i18n from '@/i18n'
import { toast } from 'sonner'
import { isLoadingInBackground } from './background-load'

const RELOADED_AT_KEY = 'halo:chunk-reload-attempted'
const RELOAD_WINDOW_MS = 60_000
/** A page this new, and not touched yet, can still be swapped without anybody noticing. */
const JUST_OPENED_MS = 15_000
const LOOK_EVERY_MS = 15 * 60_000
/** Left alone in the background this long, a page is brought up to date for when you return. */
const AWAY_MS = 3 * 60_000

let reloading = false

/** True from the moment the page is on its way out, so nothing needs to be shown on it. */
export const isReloading = () => reloading

/** What is being written is kept, and is there again afterwards. */
export function reload() {
  if (reloading) return
  reloading = true
  window.location.reload()
}

/** Reloads once. A second failure soon after means a reload does not help, so say so instead. */
function reloadOnce() {
  const lastAttemptAt = Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? '0')
  const now = Date.now()
  if (lastAttemptAt && now - lastAttemptAt < RELOAD_WINDOW_MS) return
  sessionStorage.setItem(RELOADED_AT_KEY, String(now))
  reload()
}

/** Whether this went wrong because the page is from before the last release. */
export const isMissingPart = (reason: unknown) =>
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
    reason instanceof Error ? reason.message : String(reason ?? '')
  )

/**
 * A release replaces every file, and a page opened before it still asks for the old ones. Reload to
 * get the new ones. The error itself must carry on: swallowing it would hand React an empty part.
 */
function reloadWhenPartsAreGone() {
  window.addEventListener('vite:preloadError', () => {
    // Fetched ahead of time: nobody is waiting for it, so don't reload under the reader.
    if (!isLoadingInBackground()) reloadOnce()
  })
  window.addEventListener('unhandledrejection', (event) => {
    if (!isLoadingInBackground() && isMissingPart(event.reason)) reloadOnce()
  })
}

/** Something half written, an open window, or something playing would be lost by a reload. */
function hasSomethingToLose() {
  if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return true
  const isWriting = Array.from(
    document.querySelectorAll<HTMLElement>('[contenteditable="true"], textarea, input')
  ).some((field) => {
    if (field instanceof HTMLInputElement) {
      return /^(text|search|url|email|number)$/.test(field.type) && field === document.activeElement
    }
    return !!(field instanceof HTMLTextAreaElement ? field.value : field.textContent)?.trim()
  })
  if (isWriting) return true
  return Array.from(document.querySelectorAll<HTMLMediaElement>('video, audio')).some(
    (media) => !media.paused && !media.muted
  )
}

const ENTRY = /\/assets\/index-[\w-]+\.js/

/** Whether this page already is the version that is live. A refresh always opens that one. */
async function isNewest() {
  const entry = document
    .querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]')
    ?.src.match(ENTRY)?.[0]
  try {
    const page = await fetch(`/?version=${Date.now()}`, { cache: 'no-store' })
    return !!entry && (await page.text()).match(ENTRY)?.[0] === entry
  } catch {
    return false
  }
}

/**
 * A new version is downloaded while you read and waits, so the open page keeps every file it was
 * built with. It takes over when nothing can be lost: as the page opens, or while you are away.
 * Otherwise it says it is here and leaves the moment to you.
 */
async function keepUp(workers: ServiceWorkerContainer) {
  let touched = false
  const touch = () => (touched = true)
  const touches = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
  touches.forEach((type) =>
    window.addEventListener(type, touch, { once: true, passive: true, capture: true })
  )

  const wasInstalled = !!workers.controller
  const registration = await workers.ready
  let waiting: ServiceWorker | null = null
  /** Another tab may have switched already. This page is then old, with nothing left to wait for. */
  let isOld = false
  let isOffered = false
  let hasAsked = false
  let awayTimer = 0

  const update = () => {
    if (isOld || !waiting) return reload()
    hasAsked = true
    waiting.postMessage({ type: 'SKIP_WAITING' })
  }

  const offer = () => {
    const isNew = performance.now() < JUST_OPENED_MS && !touched
    if ((isNew || document.hidden) && !hasSomethingToLose()) return update()
    if (isOffered) return
    isOffered = true
    toast(
      i18n.t('There is a new version of Halo', { defaultValue: 'There is a new version of Halo' }),
      {
        id: 'halo-update',
        duration: Infinity,
        action: { label: i18n.t('Update', { defaultValue: 'Update' }), onClick: update }
      }
    )
  }

  let hasTakenOver = wasInstalled
  workers.addEventListener('controllerchange', async () => {
    // The very first visit: the worker takes charge of the page it came with.
    if (!hasTakenOver) {
      hasTakenOver = true
      return
    }
    if (hasAsked) return reload()
    if (await isNewest()) return
    // Another tab asked. This one keeps what you are doing until you say so.
    isOld = true
    offer()
  })

  const found = (worker: ServiceWorker | null) => {
    if (!worker || !workers.controller) return
    const ready = async () => {
      if (worker.state !== 'installed') return
      // This page came from the network and is new already. Only its saved copy has to catch up.
      if (await isNewest()) return worker.postMessage({ type: 'SKIP_WAITING' })
      waiting = worker
      offer()
    }
    if (worker.state === 'installed') void ready()
    else worker.addEventListener('statechange', () => void ready())
  }
  found(registration.waiting)
  found(registration.installing)
  registration.addEventListener('updatefound', () => found(registration.installing))

  let lookedAt = Date.now()
  const look = () => {
    if (Date.now() - lookedAt < LOOK_EVERY_MS) return
    lookedAt = Date.now()
    void registration.update().catch(() => undefined)
  }
  window.setInterval(look, LOOK_EVERY_MS)
  document.addEventListener('visibilitychange', () => {
    window.clearTimeout(awayTimer)
    if (!document.hidden) return look()
    awayTimer = window.setTimeout(() => {
      if ((waiting || isOld) && !hasSomethingToLose()) update()
    }, AWAY_MS)
  })
}

export function keepAppUpToDate() {
  reloadWhenPartsAreGone()
  const workers = navigator.serviceWorker
  // Without one, every visit already loads the newest version.
  if (workers) void keepUp(workers).catch(() => undefined)
}
