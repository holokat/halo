import test from 'node:test'
import assert from 'node:assert/strict'
import { BIG_RELAY_URLS } from '@/constants'
import { getCustomFeedSubRequests } from './custom-feed'
import { createInterestsCustomFeed } from './interests-feed'

test('interests feed combines hashtags into a single relay request', () => {
  const feed = createInterestsCustomFeed(['#Tech', 'nostr', 'Music'])

  assert.deepEqual(getCustomFeedSubRequests(feed), [
    {
      urls: BIG_RELAY_URLS,
      filter: { '#t': ['tech', 'nostr', 'music'] }
    }
  ])
})
