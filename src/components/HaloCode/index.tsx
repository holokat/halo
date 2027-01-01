import { useFetchProfile } from '@/hooks'
import { createHaloCode, QUIET } from '@/lib/halo-code'
import { generateImageByPubkey } from '@/lib/pubkey'
import '@/styles/poster.css'
import { useId, useMemo, useState } from 'react'

/** A QR code whose corners are halos, around the photo of the person it leads to. */
export default function HaloCode({
  value,
  pubkey,
  label
}: {
  value: string
  pubkey: string
  label: string
}) {
  const id = useId()
  const { size, waves, eyes, hole } = useMemo(() => createHaloCode(value, true), [value])
  const { profile } = useFetchProfile(pubkey)
  const drawn = useMemo(() => generateImageByPubkey(pubkey), [pubkey])
  const [failed, setFailed] = useState<string>()
  const photo = profile?.avatar && profile.avatar !== failed ? profile.avatar : undefined
  const middle = size / 2
  const face = hole - 1
  const place = { x: middle - face, y: middle - face, width: face * 2, height: face * 2 }

  return (
    <svg
      className="h-code"
      viewBox={`${-QUIET} ${-QUIET} ${size + QUIET * 2} ${size + QUIET * 2}`}
      role="img"
      aria-label={label}
    >
      {waves.map((dots, wave) => (
        <g key={wave} className="h-wave" style={{ '--wave': wave } as React.CSSProperties}>
          {dots.map(({ x, y }) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={0.46} />
          ))}
        </g>
      ))}
      {eyes.map(({ x, y }) => (
        <g key={`${x}-${y}`} className="h-eye">
          <circle cx={x} cy={y} r={3} fill="none" stroke="currentColor" />
          <circle cx={x} cy={y} r={1.55} />
        </g>
      ))}
      <clipPath id={id}>
        <circle cx={middle} cy={middle} r={face} />
      </clipPath>
      <g className="h-face">
        <circle cx={middle} cy={middle} r={hole} className="h-halo" />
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
    </svg>
  )
}
