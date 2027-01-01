import { useFetchProfile } from '@/hooks'
import { isCalm } from '@/lib/joy'
import { generateImageByPubkey } from '@/lib/pubkey'
import '@/styles/write.css'
import { CSSProperties, useEffect, useId, useMemo, useRef, useState } from 'react'

const RINGS = 8
const FLOOR = 372
const CLIMB = 244
const FULL_NOTE = 280

/** How far along a note is, from nothing to a full one. Early words count the most. */
export function getNoteLevel(length: number, attachments: number) {
  const words = Math.log2(1 + length / 10) / Math.log2(1 + FULL_NOTE / 10)
  return Math.min(1, words + attachments * 0.25)
}

/** Your halo, rising ring by ring as you write. */
export default function WriteStage({
  pubkey,
  level,
  beat,
  state
}: {
  pubkey?: string | null
  level: number
  /** Changes with every letter. */
  beat: number
  state: 'writing' | 'listening' | 'posting'
}) {
  const ref = useRef<HTMLDivElement>(null)
  const top = useRef<SVGGElement>(null)
  const id = useId()
  const { profile } = useFetchProfile(pubkey ?? undefined)
  const drawn = useMemo(() => (pubkey ? generateImageByPubkey(pubkey) : undefined), [pubkey])
  const [failed, setFailed] = useState<string>()
  const photo = profile?.avatar && profile.avatar !== failed ? profile.avatar : undefined

  useEffect(() => {
    if (!beat || isCalm()) return
    const animation = top.current?.animate([{ transform: 'scale(1.035)' }, { transform: 'none' }], {
      duration: 220,
      easing: 'ease-out'
    })
    return () => animation?.cancel()
  }, [beat])

  useEffect(() => {
    const stage = ref.current
    if (!stage || isCalm() || !window.matchMedia('(hover: hover)').matches) return
    const lean = (event: PointerEvent) => {
      const box = stage.getBoundingClientRect()
      const x = (event.clientX - (box.left + box.width / 2)) / window.innerWidth
      stage.style.setProperty('--lean', x.toFixed(3))
    }
    window.addEventListener('pointermove', lean, { passive: true })
    return () => window.removeEventListener('pointermove', lean)
  }, [])

  return (
    <div
      ref={ref}
      className="w-stage"
      data-state={state}
      style={{ '--level': level } as CSSProperties}
      aria-hidden
    >
      <svg viewBox="0 0 248 480">
        {Array.from({ length: RINGS }, (_, i) => {
          const t = i / (RINGS - 1)
          const isTop = i === RINGS - 1
          return (
            <g
              key={i}
              className="w-ring"
              style={{ '--i': i, '--t': t, '--climb': `${-CLIMB * t}px` } as CSSProperties}
            >
              <g ref={isTop ? top : undefined}>
                <circle cx={124} cy={FLOOR} r={88 - t * 22} strokeWidth={42 - t * 6} />
                {isTop && drawn && (
                  <>
                    <clipPath id={id}>
                      <circle cx={124} cy={FLOOR} r={48.5} />
                    </clipPath>
                    <g clipPath={`url(#${id})`}>
                      {[drawn, photo].map(
                        (href, layer) =>
                          href && (
                            <image
                              key={layer}
                              href={href}
                              x={75}
                              y={FLOOR - 49}
                              width={98}
                              height={98}
                              preserveAspectRatio="xMidYMid slice"
                              onError={() => layer && setFailed(href)}
                            />
                          )
                      )}
                    </g>
                  </>
                )}
              </g>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/** The same halo on a phone: a ring around your photo that closes as you write. */
export function WriteHalo({ level, children }: { level: number; children: React.ReactNode }) {
  return (
    <div className="w-halo">
      {children}
      <svg viewBox="0 0 60 60" aria-hidden>
        <circle cx={30} cy={30} r={27.5} />
        <circle cx={30} cy={30} r={27.5} pathLength={1} strokeDashoffset={1 - level} />
      </svg>
    </div>
  )
}
