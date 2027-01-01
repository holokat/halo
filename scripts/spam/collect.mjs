// Read-only public relay sample. Run from the repo root with a fresh output path.
import { createWriteStream } from 'node:fs'
import { verifyEvent } from 'nostr-tools'
import { setTimeout as delay } from 'node:timers/promises'
const out = createWriteStream(process.argv[2], { flags: 'wx', mode: 0o600 })
const seen = new Set()
const now = Math.floor(Date.now() / 1000)
const offset = {
  audit: 43200,
  fresh: 21600,
  extra: 64800,
  check: 32400,
  benchmark: 75600,
  comparison: 54000,
  replicate: 10800
}[process.argv[3]]
const audit = offset !== undefined
const historical = process.argv[3] === 'history'
const relays =
  historical || audit
    ? ['relay.primal.net', 'relay.nostr.net', 'relay.snort.social']
    : [
        'relay.primal.net',
        'relay.nostr.net',
        'nos.lol',
        'nostr.mom',
        'relay.damus.io',
        'relay.nostr.band',
        'relay.snort.social',
        'relay.nostr.bg'
      ]
async function sample(host) {
  const socket = new WebSocket('wss://' + host)
  let page = 0,
    n = 0,
    earliest = now,
    last = now + 1,
    count = 0
  const timer = setTimeout(() => socket.close(), 12000)
  function request() {
    if (socket.readyState !== 1) return
    if (audit) last = now - 86400 * (2 + page) - ((page * 5371 + offset) % 86400)
    if (historical) last = now - 86400 * (2 + page) - ((page * 5371) % 86400)
    count = 0
    socket.send(
      JSON.stringify(['REQ', String(page), { kinds: [1, 1111, 1244], until: last - 1, limit: 500 }])
    )
  }
  socket.onopen = request
  socket.onerror = () => console.log(host, 'connection error')
  socket.onclose = () => {
    clearTimeout(timer)
    console.log(host, 'pages', page, 'unique', n)
  }
  socket.onmessage = async ({ data }) => {
    let msg
    try {
      msg = JSON.parse(data)
    } catch {
      return
    }
    const [type, sub, e] = msg
    if (sub !== String(page)) return
    timer.refresh()
    if (type === 'EOSE') {
      socket.send(JSON.stringify(['CLOSE', sub]))
      page++
      if (
        (!historical && !audit && (!count || earliest >= last)) ||
        page >= (historical || audit ? 42 : 65) ||
        seen.size >= 110000
      )
        return socket.close()
      last = earliest
      await delay(historical || audit ? 2000 : 850)
      request()
      return
    }
    if (type === 'CLOSED') return socket.close()
    if (
      type !== 'EVENT' ||
      ![1, 1111, 1244].includes(e?.kind) ||
      e.created_at >= last ||
      e.created_at < now - 86400 * 45
    )
      return
    count++
    earliest = Math.min(earliest, e.created_at)
    if (seen.has(e.id) || data.length > 24000 || !e.content?.trim()) return
    try {
      if (!verifyEvent(e)) return
    } catch {
      return
    }
    seen.add(e.id)
    n++
    const { id, pubkey, content, tags, created_at, kind } = e
    out.write(JSON.stringify({ id, pubkey, content, tags, created_at, kind, host }) + '\n')
    if (seen.size % 5000 === 0) console.log(new Date(), seen.size)
  }
}
for (const host of relays) await sample(host)
