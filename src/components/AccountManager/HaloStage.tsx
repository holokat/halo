import { useFetchProfile } from '@/hooks'
import { generateImageByPubkey } from '@/lib/pubkey'
import { cn } from '@/lib/utils'
import '@/styles/login.css'
import { ComponentType, useEffect, useId, useMemo, useRef, useState } from 'react'

export type TStageIcon = ComponentType<{ size?: number; className?: string }>

const RINGS = 8
const between = (from: number, to: number, t: number) => from + (to - from) * t
const ring = (index: number) => {
  const t = index / (RINGS - 1)
  return {
    index,
    t,
    y: between(470, 166, t),
    radius: between(122, 84, t),
    weight: between(60, 50, t)
  }
}
const rings = Array.from({ length: RINGS }, (_, index) => ring(index))
/** One more, below the stack. It fades in as the others climb, so the climb never runs out. */
const climbing = [ring(-1), ...rings]
const top = rings[RINGS - 1]

/**
 * The logo's o on its way up to become the halo. The stack leans towards the pointer, and the
 * halo shows the way in, or the person, you are looking at.
 */
export default function HaloStage({
  icon,
  person,
  friends,
  waiting = false,
  making = false
}: {
  icon?: TStageIcon
  /** Whose photo the halo holds while there is no icon to show. */
  person?: string
  /** People standing on the rings below. */
  friends?: string[]
  waiting?: boolean
  making?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  // The last icon stays while it fades. Taking it out mid-Tab would also make the dialog's focus
  // trap think the focused element had gone, and send the keyboard back to the start.
  const [Shown, setShown] = useState(() => icon)
  if (icon && icon !== Shown) setShown(() => icon)

  useEffect(() => {
    const stage = ref.current
    if (!stage || !window.matchMedia('(hover: hover)').matches) return
    const lean = (event: PointerEvent) => {
      const box = stage.getBoundingClientRect()
      const x = (event.clientX - (box.left + box.width / 2)) / window.innerWidth
      const y = (event.clientY - (box.top + box.height * 0.3)) / window.innerHeight
      stage.style.setProperty('--lean-x', x.toFixed(3))
      stage.style.setProperty('--lean-y', y.toFixed(3))
    }
    window.addEventListener('pointermove', lean, { passive: true })
    return () => window.removeEventListener('pointermove', lean)
  }, [])

  return (
    <div ref={ref} className="l-stage" data-waiting={waiting} data-making={making} aria-hidden>
      <svg viewBox="0 0 360 620" preserveAspectRatio="xMidYMin slice">
        {(making ? climbing : rings).map(({ index, t, y, radius, weight }) => (
          <g
            key={index}
            className="l-ring"
            style={
              {
                '--t': t,
                '--i': index,
                '--start': `${rings[0].y - y}px`,
                '--next-y': `${ring(index + 1).y}px`,
                '--next-r': `${ring(index + 1).radius}px`,
                '--next-w': `${ring(index + 1).weight}px`
              } as React.CSSProperties
            }
          >
            <g>
              <circle cx={180} cy={y} r={radius} strokeWidth={weight} />
              {!making && friends && index < RINGS - 1 && (
                <Friends
                  people={friends.filter((_, place) => place % (RINGS - 1) === RINGS - 2 - index)}
                  ring={index}
                  y={y + radius + weight / 2 - 25}
                />
              )}
              {index === RINGS - 1 && person && (
                <Face
                  key={person}
                  className="l-face"
                  pubkey={person}
                  x={180}
                  y={top.y}
                  radius={top.radius - top.weight / 2 + 0.5}
                />
              )}
              {index === RINGS - 1 && (
                <g className={cn('l-way', icon && 'l-way-on')}>
                  <circle cx={180} cy={top.y} r={top.radius - top.weight / 2 + 0.5} />
                  {Shown && (
                    <g transform={`translate(${180 - 29} ${top.y - 29})`}>
                      <Shown size={58} />
                    </g>
                  )}
                </g>
              )}
            </g>
          </g>
        ))}
      </svg>
    </div>
  )
}

/** Up to two people side by side on the part of a ring that the one above leaves open. */
function Friends({ people, ring: index, y }: { people: string[]; ring: number; y: number }) {
  const spread = index % 2 ? 31 : 52
  return (
    <>
      {people.slice(0, 2).map((pubkey, side) => (
        <Face
          key={pubkey}
          className="l-friend"
          pubkey={pubkey}
          x={180 + (side ? spread : -spread)}
          // The ring curves up towards its sides.
          y={y - (spread * spread) / 300}
          radius={18}
        />
      ))}
    </>
  )
}

function Face({
  pubkey,
  x,
  y,
  radius,
  className
}: {
  pubkey: string
  x: number
  y: number
  radius: number
  className: string
}) {
  const id = useId()
  const { profile } = useFetchProfile(pubkey)
  const drawn = useMemo(() => generateImageByPubkey(pubkey), [pubkey])
  const [failed, setFailed] = useState<string>()
  const photo = profile?.avatar && profile.avatar !== failed ? profile.avatar : undefined
  const place = { x: x - radius, y: y - radius, width: radius * 2, height: radius * 2 }

  return (
    <g className={className}>
      <clipPath id={id}>
        <circle cx={x} cy={y} r={radius} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <image href={drawn} {...place} />
        {photo && (
          <image
            href={photo}
            {...place}
            preserveAspectRatio="xMidYMid slice"
            onError={() => setFailed(photo)}
          />
        )}
      </g>
    </g>
  )
}
