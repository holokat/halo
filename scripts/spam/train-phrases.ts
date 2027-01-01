import { readFileSync, writeFileSync } from 'node:fs'
import { spamPhrases } from '../../src/lib/spam-phrases'
import { murmurHash3 } from '../../src/lib/nspam'

const root = process.argv[2]
const output = process.argv[3]
type Row = { family: string; content: string; split: string; y: number }
function* rows(path: string) {
  for (const line of readFileSync(path, 'utf8').split('\n')) if (line) yield JSON.parse(line) as Row
}
type Counts = Map<number, number>
const families = new Map<string, { terms: Counts; hosts: Counts; n: number }>()
const candidates = new Set<number>()
function count(map: Counts, key: number) {
  candidates.add(key)
  map.set(key, (map.get(key) ?? 0) + 1)
}
for (const { family, content } of rows(output + '/data/campaigns.jsonl')) {
  const group = families.get(family) ?? { terms: new Map(), hosts: new Map(), n: 0 }
  const { terms, hosts } = spamPhrases(content)
  group.n++
  for (const term of terms) count(group.terms, term)
  for (const host of hosts.keys()) count(group.hosts, murmurHash3('host ' + host))
  families.set(family, group)
}
// Discard every phrase or host found in any legitimate training example.
// Never consult held-out negatives, authors or evaluation folds.
for (const e of rows(root + '/data/labeled.jsonl')) {
  if (e.split !== 'train' || e.y !== 0) continue
  const { terms, hosts } = spamPhrases(e.content)
  for (const term of terms) candidates.delete(term)
  for (const host of hosts.keys()) candidates.delete(murmurHash3('host ' + host))
}
const model = [...families].map(([family, group]) => {
  const select = (map: Counts, max: number) =>
    [...map]
      .filter(([key, n]) => candidates.has(key) && n >= Math.max(3, Math.ceil(group.n * 0.04)))
      .sort((a, b) => b[1] - a[1] || a[0] - b[0])
      .slice(0, max)
      .map(([key]) => key)
  const terms = select(group.terms, 140)
  const hosts = select(group.hosts, 8)
  console.log(family, group.n, terms.length, hosts.length)
  return { terms, hosts }
})
writeFileSync(output + '/run/spam-phrases.json', JSON.stringify(model) + '\n')
