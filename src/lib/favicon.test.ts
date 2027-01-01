import assert from 'node:assert/strict'
import test from 'node:test'
import { updateNotificationFavicon } from './favicon'

test('notification badges preserve icon artwork and ignore cancelled image loads', (t) => {
  const icons = [
    { href: '/favicon-16x16.png?v=6', type: 'image/png', sizes: { value: '16x16' } },
    { href: '/halo-favicon.svg?v=6', type: 'image/svg+xml', sizes: { value: 'any' } }
  ]
  const appleIcon = { href: '/apple-touch-icon.png?v=5' }
  const images: { src: string; onload: () => void }[] = []
  const canvasSizes: number[] = []
  const sources: string[] = []
  const badgeCircles: number[][] = []
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  t.after(() => {
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument)
    else Reflect.deleteProperty(globalThis, 'document')
  })

  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: {
      querySelectorAll(selector: string) {
        assert.equal(selector, 'link[rel="icon"]')
        return icons
      },
      createElement(tag: string) {
        if (tag === 'img') {
          const image = { src: '', onload: () => {} }
          images.push(image)
          return image
        }
        assert.equal(tag, 'canvas')
        return {
          width: 0,
          height: 0,
          getContext() {
            return {
              drawImage(image: { src: string }) {
                sources.push(image.src)
              },
              beginPath() {},
              arc(...args: number[]) {
                badgeCircles.push(args)
              },
              fill() {}
            }
          },
          toDataURL() {
            canvasSizes.push(this.width)
            return `data:image/png;base64,badge-${this.width}`
          }
        }
      }
    }
  })

  const cancel = updateNotificationFavicon(true)
  images.forEach((image) => image.onload())
  assert.deepEqual(sources, ['/favicon-16x16.png?v=6', '/halo-favicon.svg?v=6'])
  assert.deepEqual(canvasSizes, [16, 64])
  assert.ok(
    icons.every((icon) => icon.href.startsWith('data:image/png') && icon.type === 'image/png')
  )
  assert.equal(appleIcon.href, '/apple-touch-icon.png?v=5')
  // The badge sits in the bottom right corner, clear of the logo's ring at the top right.
  assert.deepEqual(badgeCircles[0].slice(0, 2), [13.44, 13.44])
  cancel()

  updateNotificationFavicon(false)
  assert.equal(icons[0].href, '/favicon-16x16.png?v=6')
  assert.equal(icons[1].href, '/halo-favicon.svg?v=6')
  assert.equal(icons[1].type, 'image/svg+xml')

  const cancelPending = updateNotificationFavicon(true)
  cancelPending()
  updateNotificationFavicon(false)
  images.slice(2).forEach((image) => image.onload())
  assert.equal(icons[1].href, '/halo-favicon.svg?v=6')
  assert.equal(canvasSizes.length, 2, 'Cancelled loads must not draw or restore a stale badge')
})
