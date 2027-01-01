import { useFetchProfile } from '@/hooks'
import FollowButton from '../FollowButton'
import ProfileAbout from '../ProfileAbout'
import { SimpleUserAvatar } from '../UserAvatar'

export default function ProfileCard({ pubkey }: { pubkey: string }) {
  const { profile } = useFetchProfile(pubkey)
  const { username, about } = profile || {}

  return (
    <div className="not-prose w-full">
      <div className="flex items-center gap-4">
        <SimpleUserAvatar userId={pubkey} className="size-14" />
        <div className="q-title-sm min-w-0 flex-1 truncate">{username}</div>
        <FollowButton pubkey={pubkey} />
      </div>
      {about && <ProfileAbout about={about} className="mt-4 line-clamp-6 break-words" />}
    </div>
  )
}
