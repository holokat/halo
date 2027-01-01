import { preloadLoginDialog } from '@/components/LoginDialog'
import { preloadPostEditor } from '@/components/PostEditor'
import { loadInBackground } from '@/lib/background-load'
import { preloadPrimaryPages } from '@/page-manager/page-registry'

let started = false

/**
 * Once the first screen is up and the browser is idle, fetch the rest of the app in the order it is
 * usually opened. Every later click then finds its code already here.
 */
export function preloadRestOfApp() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (started || connection?.saveData) return
  started = true

  const steps: (() => Promise<unknown>)[] = [
    () => import('@/pages/secondary/NotePage'),
    () => import('@/pages/secondary/ProfilePage'),
    () => import('@/components/Cinema/Room'),
    preloadPrimaryPages,
    preloadPostEditor,
    preloadLoginDialog,
    () => import('@/pages/secondary/ArticlePage'),
    () => import('@/pages/secondary/SettingsPage')
  ]

  const idle = (run: () => void) =>
    window.requestIdleCallback
      ? window.requestIdleCallback(run, { timeout: 4000 })
      : window.setTimeout(run, 200)

  const next = () => {
    const step = steps.shift()
    if (!step) return
    void loadInBackground(step).then(() => idle(next))
  }
  window.setTimeout(() => idle(next), 2500)
}
