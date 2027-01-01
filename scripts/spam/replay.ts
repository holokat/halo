import { readFileSync, writeFileSync } from 'node:fs'
import { haloSpamDecision, hideFeedSpam, scoreHaloSpam } from '../../src/lib/halo-spam'
import { haloSpamFeatures } from '../../src/lib/halo-spam-features'
import { verifyEvent, type Event } from 'nostr-tools'
import { partitionReplySpam } from '../../src/lib/reply-spam'
const dir = process.argv[2]
const resultsDir = process.env.HALO_SPAM_RESULTS_DIR ?? dir + '/run'
const empty = new Set<string>()
const options = {
  safelistedPubkeys: empty,
  markedPubkeys: empty,
  checkContent: true,
  signature: 'offline',
  cachedScore: () => 0
}

for (const name of process.argv.slice(3)) {
  const rows: Event[] = readFileSync(dir + '/data/' + name + '.jsonl', 'utf8')
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s))
  const start = performance.now()
  const feed = ['current', 'ranked', 'following', 'labeled'].includes(name)
  // Standalone posts have no coordinated-reply signal. Leave borderline author
  // checks visible here and measure those separately with the baseline script.
  const hidden = feed
    ? new Set<Event>()
    : new Set(partitionReplySpam(rows, { ...options, enabled: true }).hidden)
  if (
    !feed &&
    partitionReplySpam(rows, { ...options, enabled: false }).visible.length !== rows.length
  )
    throw Error('Disabled filter changed the reply list')
  const result = rows.map((e) => {
    // Synthetic training fixtures have no author and never enter real feeds.
    let event = e.pubkey ? e : { ...e, pubkey: 'synthetic' }
    if ([6, 16].includes(e.kind) && e.content) {
      try {
        const original = JSON.parse(e.content)
        if (verifyEvent(original)) event = original
      } catch {
        // Skip malformed relay data.
      }
    }
    const decision = haloSpamDecision(event)
    if (feed && hideFeedSpam(event, { ...options, enabled: false }))
      throw Error('Disabled filter hid a post')
    return {
      id: e.id,
      decision,
      hidden: feed ? hideFeedSpam(event, { ...options, enabled: true }) : hidden.has(e)
    }
  })
  console.log(
    name,
    rows.length,
    result.filter((r) => r.hidden).length,
    'hidden,',
    result.filter((r) => r.decision === 'review').length,
    'review,',
    Math.round(performance.now() - start),
    'ms'
  )
  writeFileSync(
    resultsDir + '/' + name + '.result',
    result.map((r) => JSON.stringify(r)).join('\n') + '\n'
  )
  if (name === 'labeled') {
    const predictions = readFileSync(dir + '/run/scores.txt', 'utf8')
      .trim()
      .split('\n')
      .map(Number)
    let max = 0
    for (const [i, e] of rows.entries())
      max = Math.max(max, Math.abs(scoreHaloSpam(haloSpamFeatures(e)) - predictions[i]))
    console.log('Max absolute prediction error vs Python', max)
    if (max > 1e-6) throw Error('Export differs from training model')
  }
}
