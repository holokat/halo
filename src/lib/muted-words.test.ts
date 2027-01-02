import { Event, kinds } from 'nostr-tools'
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { makeMutedWordsCheck } from './muted-words'

const note = (
  content: string,
  tags: string[][] = [],
  kind: number = kinds.ShortTextNote
): Event => ({
  id: 'a1',
  pubkey: 'b2',
  created_at: 1000,
  kind,
  tags,
  content,
  sig: 'c3'
})
const reshare = (original: Event | null) =>
  note(original ? JSON.stringify(original) : '', [['e', 'a1']], kinds.Repost)
const hides = (word: string, event: Event, ...names: string[]) =>
  makeMutedWordsCheck([word], [])(event, ...names)

describe('muted words', () => {
  it('finds a word as a hashtag, joined to one, and in any case', () => {
    for (const text of [
      'my scruple app',
      'look at #Scruple',
      '#SCRUPLE',
      'new#scruple',
      '#scruple#design',
      '#ScrupleApp',
      'line\n#Scruple, nice'
    ]) {
      assert.equal(hides('scruple', note(text)), true, text)
    }
    assert.equal(hides('scruple', note('nothing of the kind')), false)
  })
  it('finds a hashtag that is not in the text', () => {
    assert.equal(hides('scruple', note('look', [['t', 'Scruple']])), true)
  })
  it('takes a word that was typed with a # as that hashtag', () => {
    assert.equal(hides('#scruple', note('look', [['t', 'scruple']])), true)
    assert.equal(hides('#scruple', note('a scruple of doubt')), false)
  })
  it('finds words that are written together as a hashtag', () => {
    assert.equal(hides('World Cup', note('tonight #WorldCup')), true)
    assert.equal(hides('World Cup', note('the world\ncup')), true)
  })
  it('looks at the note inside a reshare, and not at the code around it', () => {
    assert.equal(hides('scruple', reshare(note('see #Scruple'))), true)
    assert.equal(hides('scruple', reshare(note('see', [['t', 'scruple']]))), true)
    assert.equal(hides('content', reshare(note('hello'))), false)
    assert.equal(hides('scruple', reshare(null)), false)
  })
  it('looks at titles, answers of a poll, and names', () => {
    assert.equal(hides('scruple', note('', [['title', 'On Scruple']])), true)
    assert.equal(hides('scruple', note('Which?', [['option', 'x1', 'Scruple']])), true)
    assert.equal(hides('scruple', note('hi'), 'Scruple News'), true)
  })
  it('still hides muted hashtags, as whole hashtags only', () => {
    const check = makeMutedWordsCheck([], ['art'])
    assert.equal(check(note('my #Art')), true)
    assert.equal(check(reshare(note('my #art'))), true)
    assert.equal(check(note('#party')), false)
  })
  it('hides nothing when nothing is muted', () => {
    assert.equal(makeMutedWordsCheck([], [])(note('#scruple')), false)
    assert.equal(makeMutedWordsCheck([' '], [])(note('a b')), false)
  })
})
