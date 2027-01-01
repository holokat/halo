const originalFavicons = new WeakMap<HTMLLinkElement, { href: string; type: string }>()

export function updateNotificationFavicon(hasUnread: boolean) {
  let cancelled = false
  // Apple touch icons are installation artwork, not browser notification badges.
  const favicons = document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')

  favicons.forEach((favicon) => {
    if (!originalFavicons.has(favicon)) {
      originalFavicons.set(favicon, { href: favicon.href, type: favicon.type })
    }
    const original = originalFavicons.get(favicon)!

    if (!hasUnread) {
      favicon.href = original.href
      favicon.type = original.type
      return
    }

    const image = document.createElement('img')
    image.onload = () => {
      if (cancelled) return
      const size =
        Math.max(
          ...favicon.sizes.value.split(/\s+/).map((value) => Number.parseInt(value, 10) || 0)
        ) || 64
      const canvas = document.createElement('canvas')
      canvas.width = size
      canvas.height = size
      const context = canvas.getContext('2d')
      if (!context) return

      context.drawImage(image, 0, 0, size, size)
      const radius = size * 0.16
      context.beginPath()
      // Bottom right, where it leaves the logo's ring in view.
      context.arc(size - radius, size - radius, radius, 0, 2 * Math.PI)
      context.fillStyle = '#FF0000'
      context.fill()
      favicon.href = canvas.toDataURL('image/png')
      favicon.type = 'image/png'
    }
    image.src = original.href
  })

  // An older image load must not restore a badge after notifications are cleared.
  return () => {
    cancelled = true
  }
}
