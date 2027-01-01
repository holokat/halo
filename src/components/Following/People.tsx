import { useEffect, useRef, useState } from 'react'
import PersonRow from './PersonRow'

const STEP = 30

/** A long list of people, drawn as you get to them. */
export default function People({
  pubkeys,
  lastSeen,
  picked,
  onPick
}: {
  pubkeys: string[]
  lastSeen?: Map<string, number | null>
  picked?: Set<string>
  onPick?: (pubkey: string) => void
}) {
  const [count, setCount] = useState(STEP)
  const end = useRef<HTMLLIElement>(null)
  const hasMore = count < pubkeys.length

  useEffect(() => {
    if (!hasMore || !end.current) return
    const observer = new IntersectionObserver(
      ([entry]) => entry.isIntersecting && setCount((current) => current + STEP),
      { rootMargin: '800px 0px' }
    )
    observer.observe(end.current)
    return () => observer.disconnect()
  }, [hasMore, count])

  return (
    <ul className="f-list">
      {pubkeys.slice(0, count).map((pubkey) => (
        <PersonRow
          key={pubkey}
          pubkey={pubkey}
          lastSeen={lastSeen?.get(pubkey)}
          picked={picked?.has(pubkey)}
          onPick={onPick && (() => onPick(pubkey))}
        />
      ))}
      {hasMore && <li ref={end} aria-hidden className="h-px" />}
    </ul>
  )
}
