import { useNoteStatsById } from '@/hooks/useNoteStatsById'
import { useNostr } from '@/providers/NostrProvider'
import { useEffect, useRef } from 'react'

/** Liking a note puts a pencil line beside it. No two notes get quite the same one. */
export default function LikeStroke({ id }: { id: string }) {
  const { pubkey } = useNostr()
  const stats = useNoteStatsById(id)
  const liked = !!pubkey && !!stats?.likes?.some((like) => like.pubkey === pubkey)
  const seenUnliked = useRef(false)

  useEffect(() => {
    if (!liked) seenUnliked.current = true
  }, [liked])

  if (!liked) return null

  const bend = (i: number) => (parseInt(id.slice(-2 - i, -1 - i), 16) || 7) / 5
  return (
    <svg
      className="qn-stroke"
      data-draw={seenUnliked.current}
      viewBox="0 0 10 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        pathLength="1"
        vectorEffect="non-scaling-stroke"
        d={`M${3 + bend(0)} 0 C${5 - bend(1)} 28, ${6 + bend(2)} 62, ${3 + bend(3)} 100`}
      />
    </svg>
  )
}
