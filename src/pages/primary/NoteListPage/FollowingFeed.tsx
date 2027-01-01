import NormalFeed from '@/components/NormalFeed'
import { getCustomFeedSubRequests, INTERESTS_FEED_ID } from '@/lib/custom-feed'
import { useCustomFeeds } from '@/providers/CustomFeedsProvider'
import { useFeed } from '@/providers/FeedProvider'
import { useNostr } from '@/providers/NostrProvider'
import { getPubkeysFromPTags } from '@/lib/tag'
import client from '@/services/client.service'
import { TFeedSubRequest } from '@/types'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

/** A few changed people are picked up on the next visit; more are worth asking again for now. */
const isWorthAskingAgain = (changed: number, total: number) => changed >= Math.max(3, total * 0.1)

/** Joining through an invite follows many people at once. One new follow waits for the next visit. */
const MANY_NEW_FOLLOWS = 3

/**
 * The notes of the people you follow. Until you follow somebody, it shows the topics picked while
 * signing up, so a new account does not open on an empty page.
 */
export default function FollowingFeed() {
  const { t } = useTranslation()
  const { feedInfo, readerPubkey: pubkey, switchFeed } = useFeed()
  const { followListEvent } = useNostr()
  const { customFeeds } = useCustomFeeds()
  const [followsNobody, setFollowsNobody] = useState<'maybe' | 'yes' | false>(false)
  const [subRequests, setSubRequests] = useState<TFeedSubRequest[]>([])
  const [lookups, setLookups] = useState(0)
  const seenFollows = useRef({ pubkey, count: 0 })

  useEffect(() => {
    if (seenFollows.current.pubkey !== pubkey) seenFollows.current = { pubkey, count: 0 }
    if (!followsNobody || followListEvent?.pubkey !== pubkey) return
    const count = getPubkeysFromPTags(followListEvent?.tags ?? []).length
    const added = count - seenFollows.current.count
    seenFollows.current.count = count
    if (added >= MANY_NEW_FOLLOWS) setLookups((before) => before + 1)
  }, [followsNobody, followListEvent, pubkey])

  useEffect(() => {
    let cancelled = false

    async function init() {
      setFollowsNobody(false)
      if (feedInfo.feedType !== 'following' || !pubkey) {
        setSubRequests([])
        return
      }

      // Ask now, with the people and relays we already know. The rest is looked up meanwhile.
      const first = await client.fetchFollowingsQuickly(pubkey)
      if (cancelled) return
      if (first.length === 0) setFollowsNobody('maybe')
      if (first.length > 0) {
        const known = await client.generateSubRequestsForPubkeys([pubkey, ...first], pubkey, {
          cachedOnly: true
        })
        if (cancelled) return
        setSubRequests(known)
      }

      const followings = await client.fetchFollowings(pubkey)
      if (cancelled) return
      setFollowsNobody(first.length + followings.length === 0 && 'yes')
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
  }, [feedInfo.feedType, pubkey, lookups])

  const interests = customFeeds.find((feed) => feed.id === INTERESTS_FEED_ID)
  const interestRequests = useMemo(
    () => (interests ? getCustomFeedSubRequests(interests) : []),
    [interests]
  )

  if (followsNobody && interestRequests.length > 0) {
    return (
      <NormalFeed
        key="interests"
        subRequests={interestRequests}
        initialEoseThreshold={1}
        hideUntrustedNotes={false}
        ignoreHashtagLimit
      />
    )
  }

  if (followsNobody === 'yes') {
    return (
      <div className="q-end">
        {t('You don’t follow anyone yet.', { defaultValue: 'You don’t follow anyone yet.' })}{' '}
        <button type="button" className="q-word" onClick={() => void switchFeed('trending')}>
          {t('See what’s trending', { defaultValue: 'See what’s trending' })}
        </button>
      </div>
    )
  }

  return (
    <NormalFeed
      subRequests={subRequests}
      isMainFeed
      feedCacheKey={pubkey ? `following:${pubkey}` : undefined}
    />
  )
}
