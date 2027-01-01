import { useFetchWebMetadata } from '@/hooks/useFetchWebMetadata'
import { cn } from '@/lib/utils'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useMemo } from 'react'
import Image from '../Image'

export default function WebPreview({
  url,
  pubkey,
  className
}: {
  url: string
  pubkey?: string
  className?: string
}) {
  const { shouldAutoLoadMedia } = useContentPolicy()
  const { title, description, image } = useFetchWebMetadata(url)

  const hostname = useMemo(() => {
    try {
      return new URL(url).hostname
    } catch {
      return ''
    }
  }, [url])

  const autoLoadMedia = shouldAutoLoadMedia(pubkey)

  // Don't show preview if auto-load media is disabled
  if (!autoLoadMedia) {
    return null
  }

  // If we have metadata, show the full card
  if (title) {
    return (
      <div
        className={cn('q-link', className)}
        onClick={(e) => {
          e.stopPropagation()
          window.open(url, '_blank', 'noopener,noreferrer')
        }}
      >
        {image && <Image image={{ url: image }} className="q-link-photo" hideIfError />}
        <div className="min-w-0">
          <div className="line-clamp-2 font-medium">{title}</div>
          {description && <div className="line-clamp-2 text-muted-foreground">{description}</div>}
          <div className="truncate text-muted-foreground">{hostname}</div>
        </div>
      </div>
    )
  }

  // No metadata available - this means proxy is not configured
  // Just return null, the URL is already shown as a clickable link in the content
  return null
}
