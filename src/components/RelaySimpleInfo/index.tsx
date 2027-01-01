import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { getRelayDisplayName } from '@/lib/relay'
import { TRelayInfo } from '@/types'
import { HTMLProps } from 'react'
import { useTranslation } from 'react-i18next'
import RelayIcon from '../RelayIcon'
import SaveRelayDropdownMenu from '../SaveRelayDropdownMenu'
import { SimpleUserAvatar } from '../UserAvatar'

export default function RelaySimpleInfo({
  relayInfo,
  users,
  className,
  compact = false,
  ...props
}: HTMLProps<HTMLDivElement> & {
  relayInfo?: TRelayInfo
  users?: string[]
  compact?: boolean
}) {
  const { t } = useTranslation()

  const displayName = getRelayDisplayName(relayInfo)
  const showShortUrl = relayInfo?.name || relayInfo?.url.includes('lang.relays.land/')

  return (
    <div className={cn('q-relay', className)} {...props}>
      <RelayIcon url={relayInfo?.url} className={compact ? 'size-7' : 'size-10'} />
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{displayName}</div>
        {showShortUrl && (
          <div className="truncate text-muted-foreground">{relayInfo?.shortUrl}</div>
        )}
        {!compact && !!relayInfo?.description && (
          <p className="mt-1 line-clamp-2 text-muted-foreground">{relayInfo.description}</p>
        )}
        {!compact && !!users?.length && (
          <div className="q-by mt-2">
            {users.slice(0, 5).map((user) => (
              <SimpleUserAvatar key={user} userId={user} size="xSmall" />
            ))}
            <span>
              {t('{{count}} people you follow use it', {
                count: users.length,
                defaultValue: '{{count}} people you follow use it'
              })}
            </span>
          </div>
        )}
      </div>
      {relayInfo && <SaveRelayDropdownMenu urls={[relayInfo.url]} />}
    </div>
  )
}

export function RelaySimpleInfoSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('q-relay', className)} aria-hidden="true">
      <Skeleton className="size-10 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  )
}
