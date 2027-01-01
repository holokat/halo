import { cn } from '@/lib/utils'
import { ReactNode } from 'react'
import HaloCode from '.'

const RINGS = [460, 405, 350, 298, 248]

/** The sheet a code is printed on, with room for words above and below it. */
export default function Poster({
  value,
  pubkey,
  label,
  className,
  above,
  below
}: {
  value: string
  pubkey: string
  label: string
  className?: string
  above?: ReactNode
  below?: ReactNode
}) {
  return (
    <div className={cn('h-poster', className)}>
      <svg className="h-rings" viewBox="0 0 1000 1000" aria-hidden>
        {RINGS.map((radius, index) => (
          <circle
            key={radius}
            cx={500}
            cy={500}
            r={radius}
            style={{ '--i': RINGS.length - 1 - index } as React.CSSProperties}
          />
        ))}
      </svg>
      {above}
      <HaloCode value={value} pubkey={pubkey} label={label} />
      {below}
    </div>
  )
}
