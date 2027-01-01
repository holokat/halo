// Writes src/services/translate/models.json: every translation model Halo may download, and the
// fingerprint each file must have. Run again to move to newer models: node scripts/make-translation-models.mjs
//
// The models are Mozilla's Firefox Translations (MPL-2.0). Mozilla's own server does not answer web
// pages, so they come from a copy on Hugging Face, held to one version. A model is only listed if
// its fingerprint is one Mozilla published.
import { writeFileSync } from 'node:fs'

const REPO = 'midudev/firefox-translations'
const REVISION = process.argv[2] ?? '6f6acd72c26975a06a8e61b72d1fbacbd184c23f'
const MOZILLA =
  'https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data/db/models.json'

const get = async (url) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} from ${url}`)
  return response.json()
}

const [tree, mozilla] = await Promise.all([
  get(`https://huggingface.co/api/models/${REPO}/tree/${REVISION}?recursive=true&limit=1000`),
  get(MOZILLA)
])
const official = new Set(
  Object.values(mozilla.models)
    .flat()
    .flatMap(({ files }) => Object.values(files).map((file) => file.uncompressedHash))
)

const pairs = {}
for (const { type, path, size, lfs } of tree) {
  const [pair, name] = path.split('/')
  if (type !== 'file' || !name || !/\.(bin|spm)$/.test(name)) continue
  if (!lfs?.oid) throw new Error(`No fingerprint for ${path}`)
  const kind = name.startsWith('model') ? 'model' : name.startsWith('lex') ? 'lex' : 'vocab'
  ;(pairs[pair] ??= []).push([kind, name, size, lfs.oid])
}
const order = ['model', 'lex', 'vocab']
const unknown = []
for (const [pair, files] of Object.entries(pairs)) {
  // The source's words come before the target's.
  files.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]) || a[1].localeCompare(b[1]))
  const counts = order.map((kind) => files.filter(([k]) => k === kind).length)
  const isWhole = counts[0] === 1 && counts[1] === 1 && (counts[2] === 1 || counts[2] === 2)
  if (!isWhole || !official.has(files[0][3])) {
    unknown.push(pair)
    delete pairs[pair]
  }
}
writeFileSync(
  new URL('../src/services/translate/models.json', import.meta.url),
  JSON.stringify({
    base: `https://huggingface.co/${REPO}/resolve/${REVISION}/`,
    pairs: Object.fromEntries(
      Object.entries(pairs)
        .sort()
        .map(([pair, files]) => [pair, files.map(([, ...rest]) => rest)])
    )
  }) + '\n'
)
console.log(Object.keys(pairs).length, 'models; left out:', unknown.join(' ') || 'none')
