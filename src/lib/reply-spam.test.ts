import type { Event } from 'nostr-tools'
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { partitionSpam, reconcileSpamRepliesExpansionScope, withoutRepeats } from './reply-spam'

const note = (id: string, pubkey: string, more: Partial<Event> = {}): Event => ({
  id,
  pubkey,
  created_at: 1000,
  kind: 1,
  tags: [],
  content: id,
  sig: '',
  ...more
})
const ids = (events: Event[]) => events.map((event) => event.id)
const base = { enabled: true, isVouchedFor: () => false, isSpammer: () => false as const }

describe('what is hidden as spam', () => {
  it('hides spammers, and holds back whoever has not been looked at', () => {
    const result = partitionSpam([note('a', 'bad'), note('b', 'new'), note('c', 'fine')], {
      ...base,
      isSpammer: (pubkey) => (pubkey === 'new' ? undefined : pubkey === 'bad')
    })
    assert.deepEqual(
      [ids(result.hidden), ids(result.pending), ids(result.visible)],
      [['a'], ['b'], ['c']]
    )
  })
  it('never hides you, people you vouch for, or people you marked as fine', () => {
    const events = ['me', 'friend', 'safe'].map((who) => note(who, who))
    const result = partitionSpam(events, {
      ...base,
      currentPubkey: 'ME',
      safelistedPubkeys: new Set(['safe']),
      isVouchedFor: (pubkey) => pubkey === 'friend',
      isSpammer: () => true
    })
    assert.deepEqual(ids(result.visible), ['me', 'friend', 'safe'])
  })
  it('keeps what you marked hidden, even with the filter off', () => {
    const options = {
      ...base,
      enabled: false,
      markedPubkeys: new Set(['bad']),
      isSpammer: () => true
    }
    const result = partitionSpam([note('a', 'BAD'), note('b', 'other')], options)
    assert.deepEqual([ids(result.hidden), ids(result.visible)], [['a'], ['b']])
  })
  it('does not hold back a like while somebody is looked at', () => {
    const result = partitionSpam([note('a', 'new', { kind: 7 })], {
      ...base,
      isSpammer: () => undefined
    })
    assert.deepEqual(ids(result.visible), ['a'])
  })
  it('closes the spam list when the conversation changes', () => {
    assert.equal(reconcileSpamRepliesExpansionScope('a', 'a', 1), 'a')
    assert.equal(reconcileSpamRepliesExpansionScope('a', 'b', 1), undefined)
    assert.equal(reconcileSpamRepliesExpansionScope('a', 'a', 0), undefined)
  })
})

describe('repeats', () => {
  const same = { content: 'CtrlEnter  test', tags: [['e', 'n1']] }
  it('shows the same words about the same note once a day', () => {
    const events = [
      note('a', 'x', same),
      note('b', 'x', { ...same, content: 'ctrlenter test' }),
      note('c', 'y', same),
      note('d', 'x', { ...same, tags: [['e', 'n2']] }),
      note('e', 'x', { ...same, created_at: 90000 })
    ]
    assert.deepEqual(ids(withoutRepeats(events)), ['a', 'c', 'd', 'e'])
  })
  it('keeps a repeat that others answered, and every like', () => {
    const events = [
      note('a', 'x', same),
      note('b', 'x', same),
      note('c', 'x', { kind: 7, content: '+' }),
      note('d', 'x', { kind: 7, content: '+' })
    ]
    assert.deepEqual(ids(withoutRepeats(events, (event) => event.id === 'b')), ['a', 'b', 'c', 'd'])
  })
})
