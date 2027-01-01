import Image from '@/components/Image'
import { useEffect, useRef, useState } from 'react'
import { type TCinemaPhoto } from './store'

const MAX = 6
type TView = { z: number; x: number; y: number }

/** The whole photo and nothing else. Scroll or pinch to look closer, drag to move around. */
export default function Loupe({ photo, onClose }: { photo: TCinemaPhoto; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<TView>({ z: 1, x: 0, y: 0 })
  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const moved = useRef(false)

  const zoomAt = (factor: number, cx: number, cy: number) =>
    setView((v) => {
      const z = Math.min(MAX, Math.max(1, v.z * factor))
      if (z === 1) return { z, x: 0, y: 0 }
      const ox = cx - innerWidth / 2
      const oy = cy - innerHeight / 2
      const k = z / v.z
      return { z, x: ox - (ox - v.x) * k, y: oy - (oy - v.y) * k }
    })

  useEffect(() => {
    const element = box.current
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)), e.clientX, e.clientY)
    }
    element?.addEventListener('wheel', handleWheel, { passive: false })
    return () => element?.removeEventListener('wheel', handleWheel)
  }, [])

  return (
    <div
      ref={box}
      className="c-loupe"
      data-close-up={view.z > 1}
      onPointerDown={(e) => {
        if (!fingers.current.size) moved.current = false
        fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const was = fingers.current.get(e.pointerId)
        if (!was) return
        const now = { x: e.clientX, y: e.clientY }
        const other = [...fingers.current.entries()].find(([id]) => id !== e.pointerId)?.[1]
        if (Math.hypot(now.x - was.x, now.y - was.y) > 2) moved.current = true
        if (other) {
          const before = Math.hypot(was.x - other.x, was.y - other.y)
          const after = Math.hypot(now.x - other.x, now.y - other.y)
          if (before > 0) zoomAt(after / before, (now.x + other.x) / 2, (now.y + other.y) / 2)
        } else {
          setView((v) => (v.z > 1 ? { ...v, x: v.x + now.x - was.x, y: v.y + now.y - was.y } : v))
        }
        fingers.current.set(e.pointerId, now)
      }}
      onPointerUp={(e) => fingers.current.delete(e.pointerId)}
      onPointerCancel={(e) => fingers.current.delete(e.pointerId)}
      onClick={() => {
        if (!moved.current) onClose()
      }}
    >
      <div style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
        <Image
          image={photo}
          loading="eager"
          className="h-full w-full object-contain"
          classNames={{ wrapper: 'h-full w-full', errorPlaceholder: 'bg-transparent' }}
        />
      </div>
    </div>
  )
}
