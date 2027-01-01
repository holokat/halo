import FollowButton from '@/components/FollowButton'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'

export default function UserItem({
  pubkey,
  hideFollowButton,
  className
}: {
  pubkey: string
  hideFollowButton?: boolean
  className?: string
}) {
  return (
    <div className={cn('q-item', className)}>
      <UserAvatar userId={pubkey} className="q-face q-colour size-11 shrink-0" />
      <div className="min-w-0 flex-1">
        <Username
          userId={pubkey}
          className="w-fit max-w-full truncate font-medium text-foreground"
          skeletonClassName="h-4"
        />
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
