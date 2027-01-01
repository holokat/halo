import FollowButton from '@/components/FollowButton'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { TLastActivityData } from '@/hooks'
import { useMemo } from 'react'

export default function UserItem({
  pubkey,
  hideFollowButton,
  className,
  activityData,
  showLastActivity
}: {
  pubkey: string
  hideFollowButton?: boolean
  className?: string
  activityData?: TLastActivityData
  showLastActivity?: boolean
}) {
  const activityText = useMemo(() => {
    if (!activityData || !showLastActivity) return null

    if (activityData.isLoading) {
      return 'Loading'
    }

    if (activityData.daysSinceLastPost === null) {
      return 'No recent notes on your relays'
    }

    const days = activityData.daysSinceLastPost

    if (days === 0) {
      return 'Active today'
    } else if (days === 1) {
      return 'Last note 1 day ago'
    } else if (days < 30) {
      return `Last note ${days} days ago`
    } else if (days < 365) {
      const months = Math.floor(days / 30)
      return months === 1 ? 'Last note 1 month ago' : `Last note ${months} months ago`
    } else {
      const years = Math.floor(days / 365)
      return years === 1 ? 'Last note 1 year ago' : `Last note ${years} years ago`
    }
  }, [activityData, showLastActivity])

  return (
    <div className={cn('q-item', className)}>
      <UserAvatar userId={pubkey} className="q-face q-colour size-11 shrink-0" />
      <div className="min-w-0 flex-1">
        <Username
          userId={pubkey}
          className="w-fit max-w-full truncate font-medium text-foreground"
          skeletonClassName="h-4"
        />
        {showLastActivity && activityText && (
          <div className="truncate text-muted-foreground">{activityText}</div>
        )}
      </div>
      {!hideFollowButton && <FollowButton pubkey={pubkey} />}
    </div>
  )
}

export function UserItemSkeleton({ hideFollowButton }: { hideFollowButton?: boolean }) {
  return (
    <div className="q-item">
      <Skeleton className="size-11 shrink-0 rounded-full" />
      <Skeleton className="h-4 w-32" />
      {!hideFollowButton && <Skeleton className="ms-auto h-4 w-16" />}
    </div>
  )
}
