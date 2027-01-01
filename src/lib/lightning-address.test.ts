import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeLightningAddress } from './lightning-address'

test('accepts an address the way wallets show it', () => {
  assert.equal(normalizeLightningAddress('bob@getalby.com'), 'bob@getalby.com')
  assert.equal(normalizeLightningAddress(' Lightning:Bob@GetAlby.com '), 'bob@getalby.com')
  assert.equal(
    normalizeLightningAddress('bob+tips@pay.example.co.uk'),
    'bob+tips@pay.example.co.uk'
  )
})

test('refuses anything else', () => {
  for (const value of [
    '',
    'bob',
    'bob@',
    '@getalby.com',
    'bob@localhost',
    'a b@c.com',
    'lnurl1xyz',
    7,
    null
  ]) {
    assert.equal(normalizeLightningAddress(value), undefined)
  }
})
