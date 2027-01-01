// Check target notes that aren't embedded in the public Following replay.
import { readFileSync, writeFileSync } from 'node:fs'
import { verifyEvent, type Event } from 'nostr-tools'
import { haloSpamDecision } from '../../src/lib/halo-spam'

const dir = process.argv[2]
const events: Event[] = readFileSync(dir + '/data/following.jsonl', 'utf8')
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line))
const missing = new Map<string, string>()
let embedded = 0
for (const event of events) {
  if (![6, 16].includes(event.kind)) continue
  try {
    if (event.content && verifyEvent(JSON.parse(event.content))) {
      embedded++
      continue
    }
  } catch {
    // Invalid embedded events also need a relay lookup.
  }
  const id = event.tags.find((t) => t[0] === 'e')?.[1]
  if (id) missing.set(event.id, id)
}
const targets = new Map<string, Event>()
for (const relay of [
  'relay.primal.net',
  'relay.nostr.net',
  'relay.snort.social',
  ...process.argv.slice(3)
]) {
  const ids = [...new Set(missing.values())].filter((id) => !targets.has(id))
  if (!ids.length) break
  await new Promise<void>((resolve) => {
    const socket = new WebSocket('wss://' + relay)
    const end = () => {
      clearTimeout(timer)
      socket.close()
      resolve()
    }
    const timer = setTimeout(end, 10000)
    socket.onopen = () => socket.send(JSON.stringify(['REQ', 'reposts', { ids }]))
    socket.onerror = end
    socket.onmessage = ({ data }) => {
      try {
        const [type, , e] = JSON.parse(data)
        if (type === 'EOSE' || type === 'CLOSED') return end()
        if (type === 'EVENT' && ids.includes(e.id) && verifyEvent(e)) targets.set(e.id, e)
      } catch {
        // Ignore malformed relay messages.
      }
    }
  })
}
const result = [...missing].map(([repost, id]) => {
  const original = targets.get(id)
  return { repost, id, decision: original ? haloSpamDecision(original) : 'missing' }
})
console.log({
  embedded,
  requested: result.length,
  resolved: result.filter((x) => x.decision !== 'missing').length,
  hidden: result.filter((x) => x.decision === 'hide').length
})
writeFileSync(dir + '/run/repost-check.json', JSON.stringify(result))
