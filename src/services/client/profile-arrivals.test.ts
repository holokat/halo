import assert from 'node:assert/strict'
import test from 'node:test'
import { Event } from 'nostr-tools'
import { isNewerProfile, ProfileArrivals } from './profile-arrivals'

const profile = (pubkey: string, created_at: number) => ({ pubkey, created_at }) as Event
const wait = () => new Promise((resolve) => setTimeout(resolve, 80))

test('a name hears about its own person only, and only the latest version', async () => {
  const arrivals = new ProfileArrivals()
  const heard: number[] = []
  arrivals.subscribe('ann', (event) => heard.push(event.created_at))
  arrivals.announce(profile('bob', 1))
  arrivals.announce(profile('ann', 2))
  arrivals.announce(profile('ann', 3))
  await wait()
  assert.deepEqual(heard, [3])
})

test('a name that left the screen hears nothing', async () => {
  const arrivals = new ProfileArrivals()
  let count = 0
  const stop = arrivals.subscribe('ann', () => count++)
  arrivals.announce(profile('ann', 1))
  stop()
  await wait()
  assert.equal(count, 0)
})

test('an older copy never replaces a newer profile', () => {
  assert.equal(isNewerProfile(profile('ann', 1), profile('ann', 2)), false)
  assert.equal(isNewerProfile(profile('ann', 3), profile('ann', 2)), true)
  assert.equal(isNewerProfile(profile('ann', 1), undefined), true)
})
