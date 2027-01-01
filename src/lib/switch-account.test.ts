import assert from 'node:assert/strict'
import test from 'node:test'
import { answerWithin, SwitchAccountError } from './switch-account'

test('an answer in time is passed on', async () => {
  assert.equal(await answerWithin(Promise.resolve('pubkey'), 50), 'pubkey')
})

test('a refusal is passed on unchanged', async () => {
  await assert.rejects(answerWithin(Promise.reject(new Error('declined')), 50), /declined/)
})

test('a signer that never answers is given up on', async () => {
  await assert.rejects(
    answerWithin(new Promise(() => {}), 10),
    (error) => error instanceof SwitchAccountError && error.problem === 'signer-silent'
  )
})
