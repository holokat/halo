import { EASE_SPRING, isCalm, pop } from '@/lib/joy'
import { IconBookmark } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconBookmark'
import { IconBubble2 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBubble2'
import { RefObject, useEffect, useRef, useState } from 'react'

const LOCK_PX = 12
const READY_PX = 76
const MAX_PX = 118
/** The edges of the screen belong to the phone's own back gesture. */
const EDGE_PX = 26

type TPull = { side: 'save' | 'reply'; ready: boolean; top: number }

/**
 * On touch screens a note can be pushed right to save it or left to answer it. Saving presses the
 * note's own button, so it does exactly what that does.
 */
export function useSwipeNote(ref: RefObject<HTMLElement>, enabled: boolean, reply: () => void) {
  const replyRef = useRef(reply)
  replyRef.current = reply
  const [pull, setPull] = useState<TPull | null>(null)

  useEffect(() => {
    const element = ref.current
    if (!element || !enabled) return
    let start: { x: number; y: number } | null = null
    let moved = 0
    let shown: TPull | null = null

    const show = (next: TPull | null) => {
      if (shown?.side === next?.side && shown?.ready === next?.ready) return
      if (next?.ready && !shown?.ready) navigator.vibrate?.(8)
      shown = next
      setPull(next)
    }
    const handleStart = (e: TouchEvent) => {
      const touch = e.touches[0]
      const target = e.target as HTMLElement
      moved = 0
      start = null
      if (e.touches.length > 1 || target.closest('.qs, video, audio, input, pre, form')) return
      if (touch.clientX < EDGE_PX || touch.clientX > window.innerWidth - EDGE_PX) return
      start = { x: touch.clientX, y: touch.clientY }
    }
    const handleMove = (e: TouchEvent) => {
      if (!start) return
      const x = e.touches[0].clientX - start.x
      const y = e.touches[0].clientY - start.y
      if (!moved) {
        if (Math.abs(y) > LOCK_PX) start = null
        if (!start || Math.abs(x) < LOCK_PX || Math.abs(x) < Math.abs(y) * 1.6) return
        if (!window.getSelection()?.isCollapsed) return
      }
      moved = x
      const shift = Math.sign(x) * Math.min(MAX_PX, Math.abs(x) * 0.82)
      element.style.transform = `translateX(${shift}px)`
      show({
        side: x > 0 ? 'save' : 'reply',
        ready: Math.abs(shift) > READY_PX,
        // Level with the finger, as a note can be taller than the screen.
        top: start.y - (element.parentElement?.getBoundingClientRect().top ?? 0)
      })
    }
    const handleEnd = (e: TouchEvent) => {
      if (!start || !moved) return
      // The finger was moving the note, so lifting it must not open the note as well.
      if (e.cancelable) e.preventDefault()
      const acts = e.type === 'touchend' && shown?.ready ? shown.side : undefined
      const from = element.style.transform
      start = null
      moved = 0
      element.style.transform = ''
      if (!isCalm()) {
        element.animate([{ transform: from }, { transform: 'none' }], {
          duration: 420,
          easing: EASE_SPRING
        })
      }
      show(null)
      if (acts === 'reply') replyRef.current()
      if (acts === 'save') {
        const button = element.querySelector<HTMLElement>('[data-act="save"]')
        pop(button?.querySelector('svg'))
        button?.click()
      }
    }

    element.addEventListener('touchstart', handleStart, { passive: true })
    element.addEventListener('touchmove', handleMove, { passive: true })
    element.addEventListener('touchend', handleEnd)
    element.addEventListener('touchcancel', handleEnd)
    return () => {
      element.removeEventListener('touchstart', handleStart)
      element.removeEventListener('touchmove', handleMove)
      element.removeEventListener('touchend', handleEnd)
      element.removeEventListener('touchcancel', handleEnd)
    }
  }, [ref, enabled])

  return pull ? (
    <span
      className="q-swipe"
      data-ready={pull.ready}
      style={{ top: pull.top, ...(pull.side === 'save' ? { left: 8 } : { right: 8 }) }}
      aria-hidden
    >
      {pull.side === 'save' ? <IconBookmark size={21} /> : <IconBubble2 size={21} />}
    </span>
  ) : null
}
