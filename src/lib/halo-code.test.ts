import assert from 'node:assert/strict'
import test from 'node:test'
import { createHaloCode } from './halo-code'

const value = `nostr:npub1${'q'.repeat(58)}`

test('the photo never covers more than the code can lose', () => {
  const { size, hole } = createHaloCode(value, true)
  assert.ok((Math.PI * (hole + 0.6) ** 2) / size ** 2 < 0.08)
})

test('no dot sits under the photo or on an eye', () => {
  const { size, hole, waves, eyes } = createHaloCode(value, true)
  assert.equal(eyes.length, 3)
  for (const { x, y } of waves.flat()) {
    assert.ok(Math.hypot(x - size / 2, y - size / 2) >= hole)
    assert.ok(eyes.every((eye) => Math.abs(x - eye.x) > 3.5 || Math.abs(y - eye.y) > 3.5))
  }
})

test('a code without a photo keeps its middle', () => {
  const { size, waves } = createHaloCode(value, false)
  assert.ok(waves.flat().some(({ x, y }) => Math.hypot(x - size / 2, y - size / 2) < 3))
})
