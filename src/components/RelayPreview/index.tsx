import { useSecondaryPage } from '@/PageManager'
import { useFetchRelayInfos } from '@/hooks'
import { toRelay } from '@/lib/link'
import { getRelayDisplayName } from '@/lib/relay'
import { normalizeUrl, simplifyUrl } from '@/lib/url'
import { cn } from '@/lib/utils'
import { TRelayInfo } from '@/types'
import { useMemo } from 'react'

export default function RelayPreview({ urls, className }: { urls: string[]; className?: string }) {
  const normalizedUrls = useMemo(() => {
    const seen = new Set<string>()
    const uniqueUrls: string[] = []

    urls.forEach((url) => {
      const normalizedUrl = normalizeUrl(url) || url
      if (seen.has(normalizedUrl)) {
        return
      }
      seen.add(normalizedUrl)
      uniqueUrls.push(normalizedUrl)
    })

    return uniqueUrls
  }, [urls])
  const { relayInfos } = useFetchRelayInfos(normalizedUrls)

  if (normalizedUrls.length === 0) {
    return null
  }

  return (
    <div className={cn('space-y-2', className)}>
      {normalizedUrls.map((url, index) => (
        <RelayPreviewCard key={url} url={url} relayInfo={relayInfos[index]} />
      ))}
    </div>
  )
}

function RelayPreviewCard({ url, relayInfo }: { url: string; relayInfo?: TRelayInfo }) {
  const { push } = useSecondaryPage()
  const displayName = relayInfo ? getRelayDisplayName(relayInfo) : simplifyUrl(url)
  const shortUrl = relayInfo?.shortUrl || simplifyUrl(url)

  return (
    <div
      className="q-link"
      role="button"
      tabIndex={0}
      onClick={(event) => {
        event.stopPropagation()
        push(toRelay(url))
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        event.stopPropagation()
        push(toRelay(url))
      }}
    >
      <div className="min-w-0">
        <div className="line-clamp-2 font-medium">{displayName}</div>
        {relayInfo?.description && (
          <div className="line-clamp-2 text-muted-foreground">{relayInfo.description}</div>
        )}
        {shortUrl !== displayName && (
          <div className="truncate text-muted-foreground">{shortUrl}</div>
        )}
      </div>
    </div>
  )
}
