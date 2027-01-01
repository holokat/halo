import { complain } from '@/lib/ask'
import { useFollowList } from '@/providers/FollowListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

/** Following one person, for the button and for the halo. */
export function useFollowPerson(pubkey: string) {
  const { t } = useTranslation()
  const { pubkey: accountPubkey, checkLogin } = useNostr()
  const { followings, follow, unfollow } = useFollowList()
  const [updating, setUpdating] = useState(false)
  const isFollowing = followings.includes(pubkey)

  const change = (next: boolean) =>
    checkLogin(async () => {
      if (isFollowing === next || updating) return
      setUpdating(true)
      try {
        await (next ? follow : unfollow)(pubkey)
      } catch (error) {
        complain(t(next ? 'Follow failed' : 'Unfollow failed'), error)
      } finally {
        setUpdating(false)
      }
    })

  return {
    isFollowing,
    updating,
    isSelf: !!accountPubkey && pubkey === accountPubkey,
    isLoggedIn: !!accountPubkey,
    follow: () => change(true),
    unfollow: () => change(false)
  }
}
