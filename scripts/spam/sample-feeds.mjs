// Replay public feeds only. Never read the browser's credentials or publish events.
import { readFileSync, writeFileSync } from 'node:fs'
import { verifyEvent } from 'nostr-tools'
const dir = process.argv[2]
function query(host, filter) {
  return new Promise((resolve) => {
    const socket = new WebSocket('wss://' + host)
    const results = []
    const end = () => {
      clearTimeout(timer)
      resolve(results)
      socket.close()
    }
    const timer = setTimeout(end, 20000)
    socket.onopen = () => socket.send(JSON.stringify(['REQ', 'sample', filter]))
    socket.onerror = () => resolve(results)
    socket.onmessage = ({ data }) => {
      try {
        const [type, , event] = JSON.parse(data)
        if (type === 'EOSE' || type === 'CLOSED') return end()
        if (type === 'EVENT' && data.length < 500000 && verifyEvent(event)) results.push(event)
      } catch {
        // Skip malformed relay data.
      }
    }
  })
}
const save = (name, rows) => {
  console.log(name, rows.length)
  writeFileSync(dir + '/' + name + '.jsonl', rows.map((e) => JSON.stringify(e)).join('\n') + '\n', {
    flag: 'wx',
    mode: 0o600
  })
}
const trending = process.argv[3]
  ? JSON.parse(readFileSync(process.argv[3])).filter((e) => verifyEvent(e))
  : await query('trending.relays.land', { kinds: [1], limit: 100 })
save('ranked', trending)
const host = 'relay.primal.net'
const responses = await query(host, {
  kinds: [1, 1111, 1244],
  '#e': trending.map((e) => e.id),
  limit: 1500
})
save(
  'threads',
  responses.filter((e) => trending.some((t) => e.tags.some(([k, id]) => k === 'e' && id === t.id)))
)
// Use a real public follow list to test Following without signing in as anyone.
const graph = await query(host, {
  kinds: [3],
  authors: trending.slice(0, 18).map((e) => e.pubkey),
  limit: 30
})
const reader = graph.find(
  (e) => e.tags.filter((t) => t[0] === 'p').length >= 100 && e.tags.length <= 1200
)
if (reader) {
  const authors = [
    ...new Set(
      reader.tags
        .filter((t) => t[0] === 'p')
        .map((t) => t[1])
        .filter((p) => /^[a-f0-9]{64}$/.test(p))
    )
  ]
  console.log('public follows', authors.length, 'graph event', reader.id)
  let rows = []
  for (let i = 0; i < authors.length; i += 150)
    rows.push(
      ...(await query(host, { kinds: [1, 6], authors: authors.slice(i, i + 150), limit: 300 }))
    )
  save(
    'following',
    rows
      .filter((e) => authors.includes(e.pubkey))
      .sort((a, b) => b.created_at - a.created_at)
      .slice(0, 1000)
  )
}
