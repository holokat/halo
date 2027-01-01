// Part of the service worker. A new version normally waits until the open pages are done with the old
// one. But if the old one saved a web page in place of its own scripts, Halo opens blank and nobody
// can ever say they are done, so then the new version takes over at once.
self.addEventListener('install', (event) => {
  const findsBrokenFiles = async () => {
    for (const name of await caches.keys()) {
      if (!name.includes('precache')) continue
      const saved = await caches.open(name)
      for (const file of await saved.keys()) {
        if (!/\.(js|css)$/.test(new URL(file.url).pathname)) continue
        const type = (await saved.match(file))?.headers.get('content-type') ?? ''
        if (type.includes('text/html')) return true
      }
    }
    return false
  }
  event.waitUntil(findsBrokenFiles().then((isBroken) => isBroken && self.skipWaiting()))
})
