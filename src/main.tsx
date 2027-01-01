import './i18n'
import './index.css'
import './polyfill'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { isLoadingInBackground } from './lib/background-load'
import client from './services/client.service'
import storage from './services/local-storage.service'

const CHUNK_RELOAD_KEY = 'halo:chunk-reload-attempted'
const CHUNK_RELOAD_WINDOW_MS = 60_000

const reloadForChunkFailure = () => {
  // Avoid infinite reload loops if a hard refresh does not resolve it.
  const lastAttemptAt = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY) ?? '0')
  const now = Date.now()
  if (lastAttemptAt && now - lastAttemptAt < CHUNK_RELOAD_WINDOW_MS) return
  sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now))
  window.location.reload()
}

window.addEventListener('vite:preloadError', (event) => {
  // Fetched ahead of time: nobody is waiting for it, so don't reload under the reader.
  if (isLoadingInBackground()) return
  event.preventDefault()
  reloadForChunkFailure()
})

window.addEventListener('unhandledrejection', (event) => {
  const message = event.reason instanceof Error ? event.reason.message : String(event.reason ?? '')
  if (
    message.includes('Failed to fetch dynamically imported module') ||
    message.includes('Importing a module script failed')
  ) {
    reloadForChunkFailure()
  }
})

const setVh = () => {
  // Use visualViewport if available for more accurate height on mobile
  const height = window.visualViewport?.height || window.innerHeight
  document.documentElement.style.setProperty('--vh', `${height}px`)
}

// Listen to both resize and visualViewport events for better mobile support
window.addEventListener('resize', setVh)
window.addEventListener('orientationchange', setVh)
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', setVh)
  window.visualViewport.addEventListener('scroll', setVh)
}
setVh()

// New visitors land on Trending, so start asking for it before React has drawn anything.
if (storage.getAccounts().length === 0) void client.fetchTrendingNotes()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
)
