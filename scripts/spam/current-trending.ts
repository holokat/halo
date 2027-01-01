// Sample the fallback ranked feed with the same ranking functions Halo uses.
import { verifyEvent, type Event, type Filter } from 'nostr-tools'
import { writeFileSync } from 'node:fs'
import { engagementFilters, countPeople, mostPopular, rankTrending } from '../../src/lib/trending'
const hosts = ['relay.primal.net', 'relay.damus.io', 'nos.lol']
function query(host: string, filters: Filter[]) {
  return new Promise<Event[]>((resolve) => {
    const socket = new WebSocket('wss://' + host)
    const results: Event[] = []
    const end = () => {
      clearTimeout(timer)
      resolve(results)
      socket.close()
    }
    const timer = setTimeout(end, 15000)
    socket.onopen = () => socket.send(JSON.stringify(['REQ', 'sample', ...filters]))
    socket.onerror = () => resolve(results)
    socket.onmessage = ({ data }) => {
      try {
        const [type, , event] = JSON.parse(data)
        if (type === 'EOSE' || type === 'CLOSED') return end()
        if (type === 'EVENT' && data.length < 64000 && verifyEvent(event)) results.push(event)
      } catch {
        // Skip malformed relay data.
      }
    }
  })
}
async function request(filters: Filter[]) {
  const batches = await Promise.all(hosts.map((host) => query(host, filters)))
  console.log(
    'relay results',
    batches.map((b) => b.length)
  )
  return [...new Map(batches.flat().map((e) => [e.id, e])).values()]
}
const save = (name: string, rows: Event[]) => {
  console.log(name, rows.length)
  if (rows.length)
    writeFileSync(
      process.argv[2] + '/' + name + '.jsonl',
      rows.map((e) => JSON.stringify(e)).join('\n') + '\n',
      { flag: 'wx', mode: 0o600 }
    )
}
const now = Math.floor(Date.now() / 1000)
const people = countPeople(await request(engagementFilters(now)))
const ids = mostPopular(people, 120)
if (ids.length) {
  const ranked = rankTrending(await request([{ kinds: [1, 20], ids }]), people, {
    now,
    languages: ['en']
  })
  save('current', ranked)
  if (ranked.length) {
    const replies = await request([
      { kinds: [1, 1111, 1244], '#e': ranked.map((e) => e.id), limit: 500 }
    ])
    save('current-replies', replies)
  }
}
