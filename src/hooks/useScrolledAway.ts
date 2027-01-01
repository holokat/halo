import { useEffect, useState } from 'react'

/** True while someone is reading downwards, so the navigation can get out of the way. */
export function useScrolledAway(resetKey?: unknown) {
  const [away, setAway] = useState(false)

  useEffect(() => {
    setAway(false)
    const last = new WeakMap<object, number>()

    const handleScroll = (event: Event) => {
      const target = event.target
      const isPage = target === document
      if (!isPage && !(target instanceof HTMLElement && target.classList.contains('q-scroll'))) {
        return
      }
      const y = isPage ? window.scrollY : (target as HTMLElement).scrollTop
      const before = last.get(target as object) ?? y
      if (y < 90) {
        setAway(false)
      } else if (Math.abs(y - before) > 6) {
        setAway(y > before)
      } else {
        if (!last.has(target as object)) last.set(target as object, y)
        return
      }
      last.set(target as object, y)
    }

    document.addEventListener('scroll', handleScroll, { capture: true, passive: true })
    return () => document.removeEventListener('scroll', handleScroll, { capture: true })
  }, [resetKey])

  return away
}
