import './i18n'
import './index.css'
import './polyfill'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { keepAppUpToDate } from './lib/app-update'
import { ignoreStrayDrops } from './lib/stray-drops'
import client from './services/client.service'
import storage from './services/local-storage.service'

keepAppUpToDate()
ignoreStrayDrops()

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
