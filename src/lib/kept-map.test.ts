import assert from 'node:assert/strict'
import test from 'node:test'
import { KeptMap } from './kept-map.ts'

const store = new Map<string, string>()
const leaving: (() => void)[] = []
Object.assign(globalThis, {
  sessionStorage: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key)
  },
  window: { addEventListener: (_: string, run: () => void) => void leaving.push(run) }
})
const reload = () => leaving.splice(0).forEach((run) => run())

test('words survive a reload, and are gone once they are sent', () => {
  const before = new KeptMap<{ text: string }>('a')
  before.set('note', { text: 'half a thought' })
  reload()
  const after = new KeptMap<{ text: string }>('a')
  assert.deepEqual(after.get('note'), { text: 'half a thought' })
  after.delete('note')
  reload()
  assert.equal(new KeptMap('a').size, 0)
  assert.equal(store.size, 0)
})

test('a private key is never saved, and the rest still is', () => {
  const map = new KeptMap<{ text: string }>('b')
  map.set('bad', { text: `my key is nsec1${'q'.repeat(58)}` })
  map.set('good', { text: 'hello' })
  reload()
  assert.ok(!JSON.stringify([...store]).includes('nsec1'))
  assert.deepEqual([...new KeptMap('b').keys()], ['good'])
})

test('broken saved words do not stop the app', () => {
  store.set('halo:kept:c', '{oops')
  assert.equal(new KeptMap('c').size, 0)
})
