import { murmurHash3 } from './nspam'
import { spamPhrases } from './spam-phrases'
import model from './halo-spam-phrases.json'

// A term can support more than one campaign. Keep their evidence separate.
function index(field: 'terms' | 'hosts') {
  const byHash = new Map<number, number[]>()
  model.forEach((group, i) => {
    for (const hash of group[field]) {
      const groups = byHash.get(hash) ?? []
      groups.push(i)
      byHash.set(hash, groups)
    }
  })
  return byHash
}
const phrases = index('terms')
const destinations = index('hosts')

export function matchesSpamCampaign(raw: string) {
  // Skip short conversations. The only link-free training family uses Han text.
  if (raw.length < 24 || !/https?:\/\/|\p{Script=Han}/iu.test(raw)) return false
  const { terms, hosts } = spamPhrases(raw)
  const hits = new Uint16Array(model.length)
  for (const term of terms) {
    const groups = phrases.get(term)
    if (groups) for (const group of groups) hits[group]++
  }
  // Never rely on a domain alone. A forwarded link or a mention of a product is not a pitch.
  for (const [host, n] of hosts) {
    const groups = destinations.get(murmurHash3('host ' + host))
    if (groups?.some((group) => hits[group] >= (n >= 5 ? 3 : 4))) return true
  }
  // Moving the same pitch to a new domain should not reset its reputation.
  return hits.some((n) => n >= 15 && n >= terms.size * 0.12)
}
