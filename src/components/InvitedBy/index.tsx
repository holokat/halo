import { useFetchProfile } from '@/hooks'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import { SecondaryPageLink } from '@/PageManager'
import { toProfile } from '@/lib/link'
import { userIdToPubkey } from '@/lib/pubkey'
import { useTranslation } from 'react-i18next'
import { useMemo } from 'react'

interface InvitedByProps {
  pubkey: string
}

export default function InvitedBy({ pubkey }: InvitedByProps) {
  const { t } = useTranslation()
  const { profile, isFetching } = useFetchProfile(pubkey)

  // Extract join info from profile metadata
  const joinInfo = useMemo(() => {
    if (!profile) return null

    const joinedThrough = profile.joined_through
    const joinedAt = profile.joined_at

    // Return null if neither field is present
    if (!joinedThrough && !joinedAt) return null

    // Convert inviter ID to pubkey (handles npub, nprofile, or hex)
    const inviterPubkey = joinedThrough ? userIdToPubkey(joinedThrough) : null

    return {
      inviterPubkey,
      joinedAt: joinedAt
    }
  }, [profile])

  if (isFetching || !joinInfo) {
    return null
  }

  const { inviterPubkey, joinedAt } = joinInfo

  // Format join date
  const joinDate = joinedAt ? new Date(joinedAt * 1000).toLocaleDateString() : null

  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-2 text-muted-foreground">
      {joinDate && (
        <span>
          {t('Joined on')} {joinDate}
        </span>
      )}
      {inviterPubkey && (
        <span className="flex items-center gap-1.5">
          {t('Joined through')}
          <SecondaryPageLink
            to={toProfile(inviterPubkey)}
            className="flex items-center gap-1.5 hover:text-foreground"
          >
            <UserAvatar userId={inviterPubkey} size="xSmall" />
            <Username userId={inviterPubkey} />
          </SecondaryPageLink>
        </span>
      )}
    </p>
  )
}
