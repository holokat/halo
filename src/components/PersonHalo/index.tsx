import { haloColor } from '@/lib/joy'
import '@/styles/person-halo.css'
import { CSSProperties, ReactNode } from 'react'

const RINGS = [5, 4, 3, 2, 1, 0]

/** Somebody's photo in their halo, with its rings trailing off in their own colour. */
export default function PersonHalo({
  pubkey,
  worn = true,
  children
}: {
  pubkey?: string
  /** People you don't follow yet have a plain halo, as on their card. */
  worn?: boolean
  children: ReactNode
}) {
  return (
    <div
      className="ph"
      data-worn={worn}
      style={pubkey ? ({ '--them': haloColor(pubkey) } as CSSProperties) : undefined}
    >
      {pubkey &&
        RINGS.map((i) => (
          <i key={i} className="ph-ring" style={{ '--i': i } as CSSProperties} aria-hidden />
        ))}
      <i className="ph-halo" aria-hidden />
      <div className="ph-photo">{children}</div>
    </div>
  )
}
