import { useFetchWebMetadata } from '@/hooks/useFetchWebMetadata'
import { EmbeddedUrlParser, parseContent } from '@/lib/content-parser'
import { useEffect, useState } from 'react'

const WAIT_MS = 700
const MEDIA = new Set(['image', 'images', 'media', 'youtube'])

type TFound = { media: string[]; link?: string }

/** The photos, videos and the link somebody typed or pasted into the words of a note. */
export function useTypedAlong(text: string): TFound {
  const [found, setFound] = useState<TFound>({ media: [] })

  useEffect(() => {
    // An address is only complete once nothing has been added to it for a moment.
    const timer = setTimeout(() => {
      const nodes = text.includes('://') ? parseContent(text, [EmbeddedUrlParser]) : []
      const media = nodes.flatMap((node) =>
        MEDIA.has(node.type) ? ([node.data].flat() as string[]) : []
      )
      // A note shows the card of its last link only.
      const link = nodes.findLast((node) => node.type === 'url')?.data as string | undefined
      setFound((current) =>
        current.link === link && current.media.join() === media.join() ? current : { media, link }
      )
    }, WAIT_MS)
    return () => clearTimeout(timer)
  }, [text])

  return found
}

/** The card a link will have in the note. */
export function TypedLink({ url }: { url: string }) {
  const { title, image } = useFetchWebMetadata(url)
  if (!title) return null

  return (
    <div className="w-along-link">
      {image && (
        <img
          src={image}
          alt=""
          onError={(e) => e.currentTarget.style.setProperty('display', 'none')}
        />
      )}
      <span>
        <b>{title}</b>
        <span>{new URL(url).hostname.replace(/^www\./, '')}</span>
      </span>
    </div>
  )
}
