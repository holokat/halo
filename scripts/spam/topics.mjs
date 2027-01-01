import { verifyEvent } from 'nostr-tools'
import { createWriteStream } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
const out = createWriteStream(process.argv[2], { flags: 'wx', mode: 0o600 })
const seen = new Set()
for (const host of ['relay.primal.net', 'relay.nostr.net']) {
  const ws = new WebSocket('wss://' + host)
  await new Promise((resolve) => {
    ws.onopen = ws.onerror = resolve
    setTimeout(resolve, 10000)
  })
  for (const tag of [
    'memecoin',
    'pumpfun',
    'solanasecurity',
    'airdrop',
    'ico',
    'presale',
    'trading',
    'defi',
    'crypto',
    'casino',
    'forex',
    'giveaway',
    'scam',
    'phishing',
    'wallet',
    'lightning',
    'bitcoin',
    'nostr',
    'zap',
    'security'
  ]) {
    if (ws.readyState !== 1) break
    await new Promise((resolve) => {
      const timeout = setTimeout(resolve, 12000)
      ws.onmessage = ({ data }) => {
        try {
          const [type, id, e] = JSON.parse(data)
          if (id !== tag) return
          if (type === 'EOSE' || type === 'CLOSED') {
            clearTimeout(timeout)
            resolve()
            return
          }
          if (
            type === 'EVENT' &&
            e.kind === 1 &&
            data.length < 24000 &&
            !seen.has(e.id) &&
            verifyEvent(e)
          ) {
            const { pubkey, kind, content, tags, created_at, id } = e
            seen.add(id)
            out.write(
              JSON.stringify({ id, pubkey, kind, content, tags, created_at, host, topic: tag }) +
                '\n'
            )
          }
        } catch {
          // Skip malformed relay data.
        }
      }
      ws.send(JSON.stringify(['REQ', tag, { kinds: [1], '#t': [tag], limit: 500 }]))
    })
    console.log(host, tag, seen.size)
    await wait(800)
  }
  ws.close()
}
out.end()
