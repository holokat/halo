import NormalFeed from '@/components/NormalFeed'
import { useFeed } from '@/providers/FeedProvider'
import client from '@/services/client.service'
import { TFeedSubRequest } from '@/types'
import { useEffect, useState } from 'react'

/** A few changed people are picked up on the next visit; more are worth asking again for now. */
const isWorthAskingAgain = (changed: number, total: number) => changed >= Math.max(3, total * 0.1)

export default function FollowingFeed() {
  const { feedInfo, readerPubkey: pubkey } = useFeed()
  const [subRequests, setSubRequests] = useState<TFeedSubRequest[]>([])

  useEffect(() => {
    let cancelled = false

    async function init() {
      if (feedInfo.feedType !== 'following' || !pubkey) {
        setSubRequests([])
        return
      }

      // Ask now, with the people and relays we already know. The rest is looked up meanwhile.
      const first = await client.fetchFollowingsQuickly(pubkey)
      if (cancelled) return
      if (first.length > 0) {
        const known = await client.generateSubRequestsForPubkeys([pubkey, ...first], pubkey, {
          cachedOnly: true
        })
        if (cancelled) return
        setSubRequests(known)
      }

      const followings = await client.fetchFollowings(pubkey)
      if (cancelled) return
      const people = [pubkey, ...(followings.length > 0 ? followings : first)]
      const asked = new Set(first)
      const newPeople = followings.filter((person) => !asked.has(person)).length

      const unknownBefore = await client.countUnknownRelayLists(people)
      const complete = await client.generateSubRequestsForPubkeys(people, pubkey)
      const learned = unknownBefore - (await client.countUnknownRelayLists(people))
      if (cancelled) return
      if (first.length === 0 || isWorthAskingAgain(newPeople + learned, people.length)) {
        setSubRequests(complete)
      }
    }

    void init()
    return () => {
      cancelled = true
    }
  }, [feedInfo.feedType, pubkey])

  return (
    <NormalFeed
      subRequests={subRequests}
      isMainFeed
      feedCacheKey={pubkey ? `following:${pubkey}` : undefined}
    />
  )
}
