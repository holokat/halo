import assert from 'node:assert/strict'
import test from 'node:test'
import { afterText, joinWords } from './words.ts'

test('words are spaced, except where a language joins them', () => {
  assert.deepEqual(joinWords([{ text: 'Good' }, { text: 'morning.' }]), {
    text: 'Good morning.',
    joined: false
  })
  assert.deepEqual(
    joinWords([
      { text: '你', join: true },
      { text: '好', join: true }
    ]),
    {
      text: '你好',
      joined: true
    }
  )
})

test('speech follows the text before it with one space', () => {
  const spoken = { text: 'hello', joined: false }
  assert.equal(afterText('', spoken), 'hello')
  assert.equal(afterText('Oh', spoken), ' hello')
  assert.equal(afterText('Oh ', spoken), 'hello')
  assert.equal(afterText('Oh\n', spoken), 'hello')
  assert.equal(afterText('(', spoken), 'hello')
  assert.equal(afterText('你', { text: '好', joined: true }), '好')
})
