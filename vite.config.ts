import { existsSync, readFileSync } from 'fs'
import react from '@vitejs/plugin-react'
import { execSync } from 'child_process'
import path from 'path'
import { defineConfig, type ModuleNode, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import packageJson from './package.json'

const getGitHash = () => {
  try {
    return JSON.stringify(execSync('git rev-parse --short HEAD').toString().trim())
  } catch (error) {
    console.warn('Failed to retrieve commit hash:', error)
    return '"unknown"'
  }
}

const getAppVersion = () => {
  try {
    return JSON.stringify(packageJson.version)
  } catch (error) {
    console.warn('Failed to retrieve app version:', error)
    return '"unknown"'
  }
}

const createsContext = (file: string) =>
  existsSync(file) && /\bcreateContext\s*[<(]/.test(readFileSync(file, 'utf8'))

/**
 * Development only. Swapping a file in place can load a second copy of a React context, and the
 * open page then crashes with "must be used within a provider". When a change reaches a file that
 * creates a context, reload the page instead.
 */
const reloadWhenContextsChange = (): Plugin => ({
  name: 'reload-when-contexts-change',
  apply: 'serve',
  handleHotUpdate({ modules, server }) {
    const seen = new Set<ModuleNode>()
    const queue = [...modules]
    for (let mod = queue.pop(); mod; mod = queue.pop()) {
      if (seen.has(mod)) continue
      seen.add(mod)
      // Read from disk: Vite has already dropped the compiled code of everything affected.
      if (mod.file && /\/src\/.*\.tsx?$/.test(mod.file) && createsContext(mod.file)) {
        server.ws.send({ type: 'full-reload' })
        return []
      }
      queue.push(...mod.importers)
    }
  }
})

// https://vite.dev/config/
/** The saved files of the browser. This file itself runs in Node, which has none. */
declare const caches: {
  keys(): Promise<string[]>
  open(
    name: string
  ): Promise<{ match(url: string, how: { ignoreSearch: boolean }): Promise<Response | undefined> }>
}

/**
 * Runs inside the service worker, so it can't use anything from outside itself. A visit gets the
 * page that is live now. The saved one, whose files are all saved with it, is for when there is no
 * connection or it stalls.
 */
const openNewestPage = async ({ request }: { request: Request }) => {
  const live = fetch(request)
  live.catch(() => undefined)
  try {
    const page = await Promise.race([
      live,
      new Promise<undefined>((resolve) => setTimeout(() => resolve(undefined), 3000))
    ])
    if (page && page.status < 500) return page
  } catch {
    // No connection.
  }
  for (const name of await caches.keys()) {
    if (!name.includes('precache')) continue
    const saved = await (await caches.open(name)).match('/index.html', { ignoreSearch: true })
    if (saved) return saved
  }
  return live
}

export default defineConfig({
  esbuild: {
    // Translation files are incrementally maintained and may contain duplicate keys.
    // Keep the last value instead of failing production builds.
    logOverride: { 'duplicate-object-key': 'warning' }
  },
  define: {
    'import.meta.env.GIT_COMMIT': getGitHash(),
    'import.meta.env.APP_VERSION': getAppVersion()
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src')
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          // Only what every visit needs. The editor, emoji, QR and Markdown code is split by
          // where it is imported; naming it here would pull it back into startup.
          'vendor-react': ['react', 'react-dom'],
          'vendor-nostr': ['nostr-tools']
        }
      }
    }
  },
  plugins: [
    react(),
    reloadWhenContextsChange(),
    VitePWA({
      // Every visit opens the newest page. Open pages keep their files: see src/lib/app-update.ts.
      registerType: 'prompt',
      injectRegister: 'script',
      workbox: {
        skipWaiting: false,
        clientsClaim: true,
        // Keep the app itself ready offline. Languages, pictures for link previews and the 9 MB
        // spam model are kept the first time they are used instead.
        globPatterns: ['**/*.{js,css,html}', 'favicon*', 'halo-favicon.svg', 'pwa-192x192.png'],
        globIgnores: [
          '**/assets/{ar,de,es,fa,fr,hi,it,ja,ko,pl,pt-BR,pt-PT,ru,th,zh}-*.js',
          'nspam/**',
          'og/**',
          'voice/**',
          'translate/**'
        ],
        cleanupOutdatedCaches: true,
        // Saved files start afresh under this name. Some browsers hold files saved in the moments after
        // a release, when the home page was sent in their place, and would use them forever.
        cacheId: 'halo-2',
        importScripts: ['worker-rescue.js'],
        // Pages come from openNewestPage, not straight from the saved copy.
        navigateFallback: null,
        directoryIndex: 'pages-are-not-served-from-here',
        runtimeCaching: [
          { urlPattern: ({ request }) => request.mode === 'navigate', handler: openNewestPage },
          {
            urlPattern: /\/assets\/.*\.js$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'halo-scripts',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
              plugins: [
                {
                  // After a release, an old file's address answers with the home page. Keeping that
                  // as a script would break the app until the cache expired.
                  cacheWillUpdate: async ({ response }) =>
                    response.ok && /javascript/.test(response.headers.get('content-type') ?? '')
                      ? response
                      : null
                }
              ]
            }
          },
          {
            urlPattern: /\/nspam\/.*/,
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'halo-nspam' }
          }
        ]
      },
      devOptions: {
        enabled: true
      },
      manifest: {
        name: 'Halo',
        short_name: 'Halo',
        icons: [
          {
            src: '/pwa-512x512.png?v=5',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/pwa-192x192.png?v=5',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: '/pwa-512x512.png?v=5',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: '/pwa-192x192.png?v=5',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          }
        ],
        start_url: '/',
        display: 'standalone',
        background_color: '#191919',
        theme_color: '#191919',
        description: packageJson.description
      }
    })
  ]
})
