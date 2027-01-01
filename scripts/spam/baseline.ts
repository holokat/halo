// Run in the app checkout. Supply one JSONL of events and one output path.
import { readFileSync, writeFileSync } from 'node:fs'
import { NSpamClassifier, parseNSpamLightGBMModel, parseNpyFloat32 } from '../../src/lib/nspam'
const asset = (name: string) => readFileSync('public/nspam/' + name)
const config = JSON.parse(asset('config.json').toString())
const classifier = new NSpamClassifier({
  config,
  trees: parseNSpamLightGBMModel(asset('model.txt').toString(), config),
  calibX: parseNpyFloat32(asset('calib_x.npy')).values,
  calibY: parseNpyFloat32(asset('calib_y.npy')).values
})
const authors = new Map<string, any[]>()
for (const line of readFileSync(process.argv[2], 'utf8').trim().split('\n')) {
  const e = JSON.parse(line)
  const notes = authors.get(e.pubkey) ?? []
  notes.push({ content: e.content, tags: e.tags, createdAt: e.created_at })
  authors.set(e.pubkey, notes)
}
const scores: Record<string, number | null> = {}
for (const [key, notes] of authors) {
  scores[key] = classifier.score(notes.sort((a, b) => b.createdAt - a.createdAt).slice(0, 10))
}
writeFileSync(process.argv[3], JSON.stringify(scores))
console.log(
  'authors',
  authors.size,
  'flagged',
  Object.values(scores).filter((s) => s != null && s >= 0.85).length
)
