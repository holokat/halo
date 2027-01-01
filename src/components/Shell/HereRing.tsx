import { isCalm } from '@/lib/joy'
import { useEffect, useRef } from 'react'

/** A small halo over the place you are in. It hops across when you go somewhere else. */
export default function HereRing() {
  const ring = useRef<HTMLSpanElement>(null)
  const last = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const element = ring.current
    const bar = element?.parentElement
    if (!element || !bar) return

    const settle = (moves: boolean) => {
      const icon = bar.querySelector('[aria-current="page"] svg')?.getBoundingClientRect()
      const box = bar.getBoundingClientRect()
      element.dataset.on = String(!!icon?.width)
      if (!icon?.width) {
        last.current = null
        return
      }
      const next = { x: icon.right - box.left - 2, y: icon.top - box.top - 5 }
      const from = last.current
      last.current = next
      element.style.transform = `translate(${next.x}px, ${next.y}px)`
      if (!moves || !from || isCalm() || (from.x === next.x && from.y === next.y)) return
      const distance = Math.abs(next.x - from.x)
      const top = Math.min(from.y, next.y) - Math.min(18, 7 + distance * 0.03)
      element.animate(
        [
          { transform: `translate(${from.x}px, ${from.y}px)` },
          {
            transform: `translate(${(from.x + next.x) / 2}px, ${top}px)`,
            offset: 0.46,
            easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)'
          },
          { transform: `translate(${next.x}px, ${next.y}px) scale(1.25, 0.75)`, offset: 0.84 },
          { transform: `translate(${next.x}px, ${next.y}px)` }
        ],
        { duration: Math.min(560, 340 + distance * 0.25), easing: 'cubic-bezier(0.1, 0.4, 0.5, 1)' }
      )
    }

    settle(false)
    const places = new MutationObserver(() => settle(true))
    places.observe(bar, { subtree: true, attributeFilter: ['aria-current'] })
    const sizes = new ResizeObserver(() => settle(false))
    sizes.observe(bar)
    return () => {
      places.disconnect()
      sizes.disconnect()
    }
  }, [])

  return <span ref={ring} className="q-here" aria-hidden />
}
