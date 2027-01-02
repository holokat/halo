import type { Event } from 'nostr-tools'
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { StrangersService } from './strangers.service'

const note = (id: string, pubkey: string, content = 'hello'): Event => ({
  id,
  pubkey,
  content,
  created_at: 1000,
  kind: 1,
  tags: [],
  sig: ''
})
/** Stands in for the model: whoever wrote "spam" twice is a spammer. */
const judge = (notes: readonly Event[]) => ({
  isSpam: notes.filter((one) => one.content === 'spam').length > 1
})
function box() {
  const held = new Map<string, string>()
  return {
    getItem: (name: string) => held.get(name) ?? null,
    setItem: (name: string, value: string) => void held.set(name, value)
  }
}

const after = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

describe('looking at strangers', () => {
  it('reads the latest notes of each once, and tells the page', async () => {
    const service = new StrangersService({
      loadJudge: async () => judge,
      storage: box(),
      now: () => 5000
    })
    const asked: string[][] = []
    service.loadNotes = async (people) => {
      asked.push(people)
      service.ingest([note('1', 'bad', 'spam'), note('2', 'bad', 'spam'), note('3', 'good')])
    }
    let changes = 0
    service.subscribe(() => void changes++)
    service.want(['bad'])
    service.want(['good', 'bad'])
    assert.equal(service.isSpammer('bad'), undefined)
    await after(200)
    assert.deepEqual(asked, [['bad', 'good']])
    assert.deepEqual([service.isSpammer('bad'), service.isSpammer('good')], [true, false])
    assert.ok(changes > 0)
  })

  it('knows at once when the page itself gives somebody away', async () => {
    const service = new StrangersService({ loadJudge: async () => judge, storage: box() })
    await service.preload()
    service.ingest([note('1', 'bad', 'spam')])
    assert.equal(service.isSpammer('bad'), undefined)
    service.ingest([note('2', 'bad', 'spam')])
    assert.equal(service.isSpammer('bad'), true)
  })

  it('does not keep a reply waiting when relays are slow', async () => {
    const service = new StrangersService({
      loadJudge: async () => judge,
      storage: box(),
      patience: 300
    })
    service.loadNotes = () => new Promise(() => {})
    service.want(['slow'])
    await after(150)
    assert.equal(service.isSpammer('slow'), undefined)
    await after(250)
    assert.equal(service.isSpammer('slow'), false)
  })

  it('remembers what it found, and looks again at people after a day', async () => {
    const storage = box()
    let now = 5000
    const options = { loadJudge: async () => judge, storage, now: () => now }
    const first = new StrangersService(options)
    first.ingest([note('1', 'bad', 'spam'), note('2', 'bad', 'spam')])
    first.want(['bad', 'good'])
    await after(200)
    const later = new StrangersService(options)
    const asked: string[][] = []
    later.loadNotes = async (people) => void asked.push(people)
    assert.deepEqual([later.isSpammer('bad'), later.isSpammer('good')], [true, false])
    now += 2 * 86400
    later.want(['bad', 'good'])
    await after(200)
    assert.deepEqual(asked, [['good']])
  })

  it('shows everybody when the model cannot be fetched, and tries again', async () => {
    let fails = true
    const loadJudge = async () => {
      if (fails) throw new Error('offline')
      return judge
    }
    const service = new StrangersService({ loadJudge, storage: box(), patience: 200 })
    service.ingest([note('1', 'bad', 'spam'), note('2', 'bad', 'spam')])
    service.want(['bad'])
    await after(400)
    assert.equal(service.isSpammer('bad'), false)
    fails = false
    service.want(['bad'])
    await after(200)
    assert.equal(service.isSpammer('bad'), true)
  })
})
