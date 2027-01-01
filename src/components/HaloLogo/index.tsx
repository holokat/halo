import { askForLatest, isCalm, onHaloHop, ripple } from '@/lib/joy'
import { usePrimaryPage } from '@/PageManager'
import { useNotification } from '@/providers/NotificationContext'
import { PointerEvent, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { HaloWordmark } from '../HaloMark'

const DRAG_STARTS_PX = 5
/** Pulled down this far and let go, the halo fetches the latest notes on its way back. */
const REFRESH_PX = 64
const STIFFNESS = 210
const DAMPING = 11

/** Further pulls move it less and less, like elastic. */
const stretch = (distance: number) => distance / (1 + Math.abs(distance) / 260)

/** The name in the corner. Its halo can be pulled off and flung, and always comes back. */
export default function HaloLogo() {
  const { t } = useTranslation()
  const { navigate } = usePrimaryPage()
  const { hasNewNotification } = useNotification()
  const button = useRef<HTMLButtonElement>(null)
  const at = useRef({ x: 0, y: 0, speedX: 0, speedY: 0, moved: 0 })
  const start = useRef<{ x: number; y: number; id: number; dragged: boolean } | null>(null)
  const wasDragged = useRef(false)
  const frame = useRef(0)

  const getRing = () => button.current?.querySelector<SVGCircleElement>('.logo-ring') ?? null

  const place = (x: number, y: number) => {
    const ring = getRing()
    const svg = ring?.ownerSVGElement
    if (!ring || !svg) return
    at.current.x = x
    at.current.y = y
    // The drawing has its own units.
    const unit = svg.viewBox.baseVal.height / (svg.getBoundingClientRect().height || 1)
    ring.style.transform = x || y ? `translate(${x * unit}px, ${y * unit}px)` : ''
  }

  const springBack = () => {
    let before = performance.now()
    const step = (now: number) => {
      const seconds = Math.min(0.032, (now - before) / 1000)
      before = now
      const { x, y } = at.current
      at.current.speedX += (-STIFFNESS * x - DAMPING * at.current.speedX) * seconds
      at.current.speedY += (-STIFFNESS * y - DAMPING * at.current.speedY) * seconds
      const nextX = x + at.current.speedX * seconds
      const nextY = y + at.current.speedY * seconds
      const isHome =
        Math.hypot(nextX, nextY) < 0.3 && Math.hypot(at.current.speedX, at.current.speedY) < 6
      if (isHome || isCalm()) return place(0, 0)
      place(nextX, nextY)
      frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }

  const hop = () => {
    const ring = getRing()
    if (!ring || isCalm() || start.current) return
    const size = ring.ownerSVGElement?.viewBox.baseVal.height ?? 0
    ring.animate(
      [
        { transform: 'scale(1.12, 0.86)', easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' },
        {
          transform: `translateY(${-size * 0.42}px) scale(0.94, 1.08)`,
          offset: 0.38,
          easing: 'cubic-bezier(0.6, 0, 0.8, 0.4)'
        },
        { transform: 'scale(1.16, 0.84)', offset: 0.72 },
        { transform: 'none' }
      ],
      { duration: 620 }
    )
  }

  useEffect(() => onHaloHop(hop), [])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  useEffect(() => {
    if (hasNewNotification) hop()
  }, [hasNewNotification])

  const handleDown = (e: PointerEvent) => {
    if (e.button !== 0) return
    cancelAnimationFrame(frame.current)
    wasDragged.current = false
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId, dragged: false }
    // At once, as a quick pull has left the logo before the next move is noticed.
    button.current?.setPointerCapture(e.pointerId)
  }

  const handleMove = (e: PointerEvent) => {
    const from = start.current
    if (!from || from.id !== e.pointerId) return
    const x = e.clientX - from.x
    const y = e.clientY - from.y
    if (!from.dragged) {
      if (Math.hypot(x, y) < DRAG_STARTS_PX) return
      from.dragged = true
    }
    const elapsed = Math.max(8, e.timeStamp - at.current.moved)
    const nextX = stretch(x)
    const nextY = stretch(y)
    at.current.speedX = ((nextX - at.current.x) / elapsed) * 1000
    at.current.speedY = ((nextY - at.current.y) / elapsed) * 1000
    at.current.moved = e.timeStamp
    place(nextX, nextY)
    button.current?.toggleAttribute('data-ready', y > REFRESH_PX)
  }

  const handleUp = (e: PointerEvent) => {
    const from = start.current
    if (!from || from.id !== e.pointerId) return
    start.current = null
    button.current?.removeAttribute('data-ready')
    if (!from.dragged) return
    wasDragged.current = true
    if (e.type === 'pointerup' && e.clientY - from.y > REFRESH_PX) {
      const ring = getRing()
      if (ring) ripple(ring, { size: 90 })
      askForLatest()
    }
    springBack()
  }

  return (
    <button
      ref={button}
      type="button"
      className="q-home"
      aria-label="Halo"
      title={t('Pull the halo down for new notes', {
        defaultValue: 'Pull the halo down for new notes'
      })}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') hop()
      }}
      onDragStart={(e) => e.preventDefault()}
      onClick={() => {
        if (wasDragged.current) {
          wasDragged.current = false
          return
        }
        navigate('home')
      }}
    >
      <HaloWordmark />
    </button>
  )
}
