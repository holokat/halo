import { isLoadingInBackground } from './background-load'

const RELOADED_AT_KEY = 'halo:chunk-reload-attempted'
const RELOAD_WINDOW_MS = 60_000
/** Later than this, somebody is already reading. The update then waits for the next visit. */
const SWAP_WITHIN_MS = 4_000

let reloading = false

/** True from the moment the page is on its way out, so nothing needs to be shown on it. */
export const isReloading = () => reloading

/** Reloads once. A second failure soon after means a reload does not help, so say so instead. */
function reloadOnce() {
  if (reloading) return
  const lastAttemptAt = Number(sessionStorage.getItem(RELOADED_AT_KEY) ?? '0')
  const now = Date.now()
  if (lastAttemptAt && now - lastAttemptAt < RELOAD_WINDOW_MS) return
  sessionStorage.setItem(RELOADED_AT_KEY, String(now))
  reloading = true
  window.location.reload()
}

const isMissingPart = (reason: unknown) =>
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

/**
 * A new version is downloaded while you read and waits, so the open page keeps every file it was
 * built with. It takes over here, at the start of the next visit, before there is anything to lose.
 */
async function startWaitingUpdate() {
  const workers = navigator.serviceWorker
  if (!workers?.controller) return
  const waiting = (await workers.getRegistration())?.waiting
  if (!waiting) return

  const startedAt = performance.now()
  workers.addEventListener(
    'controllerchange',
    () => {
      if (performance.now() - startedAt < SWAP_WITHIN_MS) reloadOnce()
    },
    { once: true }
  )
  waiting.postMessage({ type: 'SKIP_WAITING' })
}

export function keepAppUpToDate() {
  reloadWhenPartsAreGone()
  void startWaitingUpdate().catch(() => undefined)
}
