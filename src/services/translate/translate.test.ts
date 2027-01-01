import assert from 'node:assert/strict'
import test from 'node:test'
import { detectLanguage } from './detect'
import { collectPieces, putTogether, splitText } from './text'

const HEARD = [
  ['es', 'Buenos días a todos, hoy por fin terminé de montar mi nodo y funciona perfecto.'],
  ['de', 'Ja, ich glaube damit könntest Du Recht behalten.'],
  ['fr', 'Dakar — Le Programme national de lutte contre le paludisme mobilise les professionnels'],
  ['pt', 'A versão original já nos causa desgraças o suficiente'],
  ['ja', '今日はいい天気ですね。散歩に行きたい。'],
  ['ja', '最高 #ゲーム'],
  ['zh', '新一年第一天，六点半起来准备爬山'],
  ['ko', '오늘 날씨가 정말 좋네요'],
  ['ru', 'За год не сделал ни одной покупки, надеюсь и дальше придерживаться'],
  ['en', 'Good morning everyone, this is the best day of the year and I am happy to be here']
]
const LEFT_ALONE = [
  'GM ☀️',
  'Happy New Year, Hodlers! https://example.com/a.jpg',
  'nostr:npub1abc #bitcoin #art',
  '大吉😆',
  '{"type":"zone_presence","zone":"4j4nftj"}',
  "I'm listening to Je ne suis pas humaniste and it is the best song of the year",
  'la la la'
]

test('tells which language a note is in', () => {
  for (const [language, text] of HEARD) assert.equal(detectLanguage(text), language, text)
})

test('leaves short, mixed and machine-made notes alone', () => {
  for (const text of LEFT_ALONE) assert.ok([undefined, 'en'].includes(detectLanguage(text)), text)
})

const note = '- Hola a todos 🌅🌅\n\nEl mundo  \n42'

test('keeps emoji, line breaks, bullets and spaces where they were', () => {
  const translated = new Map([
    ['Hola a todos', 'Hello everyone'],
    ['El mundo', 'The world']
  ])
  assert.equal(putTogether(note, translated), '- Hello everyone 🌅🌅\n\nThe world  \n42')
  assert.equal(
    splitText(note)
      .map(({ text }) => text)
      .join(''),
    note
  )
})

test('takes only the beginning of a long note when asked', () => {
  assert.deepEqual(collectPieces(['uno dos\n'.repeat(3) + 'tres cuatro'], 5), ['uno dos'])
})
