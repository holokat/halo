import { cn } from '@/lib/utils'
import { TImetaInfo } from '@/types'
import { CSSProperties, MouseEventHandler } from 'react'
import Image from '../Image'

/** A photo that waits, blurred, until someone asks to see it. */
export default function ObscuredImagePreview({
  image,
  label,
  compact = false,
  className,
  style,
  onView
}: {
  image: TImetaInfo
  label: string
  compact?: boolean
  className?: string
  style?: CSSProperties
  onView: MouseEventHandler<HTMLButtonElement>
}) {
  return (
    <button
      type="button"
      className={cn('relative isolate block overflow-hidden bg-card', className)}
      style={style}
      aria-label={label}
      onClick={onView}
    >
      <Image
        aria-hidden="true"
        image={image}
        className="pointer-events-none select-none object-cover"
        classNames={{ wrapper: 'pointer-events-none absolute -inset-6 opacity-40 blur-2xl' }}
      />
      {!compact && (
        <span className="absolute inset-0 grid place-items-center text-[15px] font-medium">
          {label}
        </span>
      )}
    </button>
  )
}
