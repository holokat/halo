import { HALO_MARK, HALO_WORD } from './artwork'

type TLogo = { className?: string }

/** The h with its halo, for small square places. */
export default function HaloMark({ className }: TLogo) {
  const { size, letter, ring } = HALO_MARK
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} aria-hidden focusable="false">
      <path fill="currentColor" d={letter} />
      <circle
        cx={ring.x}
        cy={ring.y}
        r={ring.radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={ring.weight}
      />
    </svg>
  )
}

/** The name, with its o floating up to become the halo. */
export function HaloWordmark({ className }: TLogo) {
  const { width, height, letters, ring } = HALO_WORD
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden focusable="false">
      <path fill="currentColor" d={letters} />
      <circle
        className="logo-ring"
        cx={ring.x}
        cy={ring.y}
        r={ring.radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={ring.weight}
      />
    </svg>
  )
}
