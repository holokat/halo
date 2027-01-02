import { useFetchProfile } from '@/hooks'
import { useFollowPerson } from '@/hooks/useFollowPerson'
import { haloColor, isCalm, ripple } from '@/lib/joy'
import { formatPubkey } from '@/lib/pubkey'
import '@/styles/person-card.css'
import { CSSProperties, PointerEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import FollowButton from '../FollowButton'
import MuteButton from '../MuteButton'
import ProfileAbout from '../ProfileAbout'
import { SimpleUserAvatar } from '../UserAvatar'

/** Where the halo waits, from the middle of the photo: the same corner as in the logo. */
const WAITING = { x: 70, y: -50, scale: 0.36 }
const CATCH_PX = 52
const DRAG_STARTS_PX = 4

/**
 * Somebody's card. Until you follow them their halo floats beside them; drag it onto their photo,
 * or press it, and it is theirs.
 */
export default function ProfileCard({ pubkey }: { pubkey: string }) {
  const { t } = useTranslation()
  const { profile } = useFetchProfile(pubkey)
  const { isFollowing, updating, isSelf, follow } = useFollowPerson(pubkey)
  const art = useRef<HTMLDivElement>(null)
  const halo = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ x: number; y: number; dragged: boolean } | null>(null)
  const [held, setHeld] = useState<{ x: number; y: number } | null>(null)
  const [given, setGiven] = useState(false)
  const wears = isFollowing || isSelf || given
  const wore = useRef(wears)
  const name = profile?.username ?? formatPubkey(pubkey)

  // If following did not work out, the halo goes back to waiting.
  useEffect(() => {
    if (!given || updating) return
    const timer = setTimeout(() => setGiven(false), 600)
    return () => clearTimeout(timer)
  }, [given, updating])

  useEffect(() => {
    if (wears && !wore.current && halo.current) {
      const box = art.current?.querySelector('.pc-photo')
      const color = haloColor(pubkey)
      if (box) [0, 110].forEach((delay) => ripple(box, { size: 230, color, delay: 180 + delay }))
    }
    wore.current = wears
  }, [wears, pubkey])

  const lean = (e: PointerEvent) => {
    const box = art.current?.getBoundingClientRect()
    if (!box || e.pointerType !== 'mouse' || isCalm()) return
    art.current?.style.setProperty('--x', ((e.clientX - box.left) / box.width - 0.5).toFixed(3))
    art.current?.style.setProperty('--y', ((e.clientY - box.top) / box.height - 0.5).toFixed(3))
  }

  const give = () => {
    setGiven(true)
    void follow()
  }

  const closeness = held ? Math.max(0, 1 - Math.hypot(held.x, held.y) / 86) : 0
  const place = wears
    ? { x: 0, y: 0, scale: 1 }
    : held
      ? { ...held, scale: WAITING.scale + (1 - WAITING.scale) * closeness }
      : WAITING

  return (
    <div
      className="pc"
      data-card-of={pubkey}
      style={{ '--them': haloColor(pubkey) } as CSSProperties}
      onPointerMove={lean}
    >
      <div className="pc-art" ref={art}>
        {[3, 2, 1, 0].map((i) => (
          <i key={i} className="pc-ring" style={{ '--i': i } as CSSProperties} aria-hidden />
        ))}
        <div className="pc-photo">
          <SimpleUserAvatar userId={pubkey} className="size-full" />
        </div>
        <button
          ref={halo}
          type="button"
          className="pc-halo"
          data-wears={wears}
          data-held={!!held}
          // The Follow button does the same for the keyboard.
          tabIndex={-1}
          disabled={wears}
          aria-hidden
          title={
            wears
              ? undefined
              : t('Give {{name}} their halo', {
                  name,
                  defaultValue: 'Give {{name}} their halo'
                })
          }
          style={{ transform: `translate(${place.x}px, ${place.y}px) scale(${place.scale})` }}
          onPointerDown={(e) => {
            if (e.button !== 0 || wears) return
            e.preventDefault()
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { x: e.clientX, y: e.clientY, dragged: false }
          }}
          onPointerMove={(e) => {
            const from = drag.current
            if (!from) return
            const x = e.clientX - from.x
            const y = e.clientY - from.y
            if (!from.dragged && Math.hypot(x, y) < DRAG_STARTS_PX) return
            from.dragged = true
            setHeld({ x: WAITING.x + x, y: WAITING.y + y })
          }}
          onPointerUp={() => {
            const from = drag.current
            drag.current = null
            setHeld(null)
            if (!from) return
            if (!from.dragged || (held && Math.hypot(held.x, held.y) < CATCH_PX)) give()
          }}
          onPointerCancel={() => {
            drag.current = null
            setHeld(null)
          }}
        >
          <i />
        </button>
      </div>
      <div className="pc-words">
        <div className="pc-top">
          <div className="pc-name">{name}</div>
          <div className="pc-do">
            <MuteButton pubkey={pubkey} iconOnly />
            <FollowButton pubkey={pubkey} />
          </div>
        </div>
        {profile?.about && <ProfileAbout about={profile.about} className="pc-about break-words" />}
      </div>
    </div>
  )
}
