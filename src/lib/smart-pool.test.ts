import assert from 'node:assert/strict'
import test, { mock } from 'node:test'
import { SimplePool } from 'nostr-tools'
import { SmartPool } from './smart-pool'

test('a relay that is away is left alone for a while, and tried again when it matters', async () => {
  let attempts = 0
  mock.method(SimplePool.prototype, 'ensureRelay', async () => {
    attempts++
    throw new Error('no connection')
  })
  mock.timers.enable({ apis: ['Date'] })
  try {
    const pool = new SmartPool()
    const reach = () => assert.rejects(pool.ensureRelay('wss://away.example'))

    await Promise.all([reach(), reach()])
    assert.equal(attempts, 2)
    await reach()
    assert.equal(attempts, 2)

    mock.timers.tick(15_000)
    await reach()
    assert.equal(attempts, 3)
    // The second failure earns a longer rest.
    mock.timers.tick(15_000)
    await reach()
    assert.equal(attempts, 3)

    pool.wake(['wss://away.example'])
    await reach()
    assert.equal(attempts, 4)
  } finally {
    mock.restoreAll()
    mock.timers.reset()
  }
})
