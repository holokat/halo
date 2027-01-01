import { useOptionalNostr } from '@/providers/NostrProvider'
import scheduledPostsService, {
  scheduledPostsChangedEventName,
  type TScheduledPost
} from '@/services/scheduled-posts.service'
import { useEffect, useMemo, useState } from 'react'

/** The notes of this account that are waiting for their time, the next one first. */
export function useScheduledPosts(): TScheduledPost[] {
  const pubkey = useOptionalNostr()?.account?.pubkey
  const [posts, setPosts] = useState(() => scheduledPostsService.getScheduledPosts())

  useEffect(() => {
    const read = () => setPosts(scheduledPostsService.getScheduledPosts())
    read()
    window.addEventListener(scheduledPostsChangedEventName, read)
    return () => window.removeEventListener(scheduledPostsChangedEventName, read)
  }, [])

  return useMemo(() => posts.filter((post) => post.accountPubkey === pubkey), [posts, pubkey])
}
