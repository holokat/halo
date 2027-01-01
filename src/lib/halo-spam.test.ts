import assert from 'node:assert/strict'
import test from 'node:test'
import type { Event } from 'nostr-tools'
import { coordinatedReplies, haloSpamDecision, hideFeedSpam } from './halo-spam.ts'
import { partitionReplySpam } from './reply-spam.ts'

// Synthetic fixtures are classified as text. No links are fetched.
const pitch = 'Claim your free ETH airdrop! Connect your wallet now https://wallet7.example/'
function note(content: string, pubkey = 'a', parent = 'parent'): Event {
  return {
    id: pubkey + parent,
    pubkey,
    created_at: 1,
    kind: 1,
    tags: [['e', parent]],
    content,
    sig: ''
  }
}
const defaults = {
  enabled: true,
  markedPubkeys: new Set<string>(),
  safelistedPubkeys: new Set<string>()
}
const checks = { ...defaults, checkContent: true, signature: 'local', cachedScore: () => undefined }

test('token pitches are hidden, including ones with lookalike letters', () => {
  const mixed =
    'Сhесk wSАТS Аirdrор. Season 1 has bеgun. Claim now. https://example.test/eligibility/ npub1' +
    'x'.repeat(58)
  for (const kind of [1, 1111, 1244, 20]) {
    assert.equal(haloSpamDecision({ ...note(pitch), kind }), 'hide')
    assert.equal(haloSpamDecision({ ...note(mixed), kind }), 'hide')
  }
  assert.equal(haloSpamDecision({ ...note(pitch), kind: 7 }), 'show')
})

test('quoted scams, warnings and ordinary Bitcoin discussion stay visible', () => {
  for (const body of [
    'Never send anyone your seed phrase. ' + pitch,
    'Is this a scam? ' + pitch,
    'How do Lightning fees work?',
    'BTC and ETH have different fee markets.'
  ]) {
    assert.equal(haloSpamDecision(note(body)), 'show')
  }
})

test('turning filtering off restores posts and replies without undoing explicit choices', () => {
  const ad = note(pitch)
  assert.equal(hideFeedSpam(ad, defaults), true)
  assert.equal(hideFeedSpam(ad, { ...defaults, enabled: false }), false)
  assert.equal(partitionReplySpam([ad], { ...checks, enabled: false }).visible.length, 1)
  assert.equal(
    partitionReplySpam([ad], { ...checks, followedPubkeys: new Set(['a']) }).hidden.length,
    1
  )
  for (const overrides of [{ currentPubkey: 'A' }, { safelistedPubkeys: new Set(['a']) }]) {
    assert.equal(hideFeedSpam(ad, { ...defaults, ...overrides }), false)
    assert.deepEqual(partitionReplySpam([ad], { ...checks, ...overrides }).visible, [ad])
  }
  const manual = { enabled: false, markedPubkeys: new Set(['a']) }
  assert.equal(hideFeedSpam(ad, { ...defaults, ...manual }), true)
  assert.deepEqual(partitionReplySpam([ad], { ...checks, ...manual }).hidden, [ad])
})

test('repeated pleasantries need independent authors replying to the same parent', () => {
  const text = 'Great point, completely agree.'
  const batch = ['a', 'b', 'c'].map((key) => note(text, key))
  assert.equal(coordinatedReplies([batch[0], batch[0], batch[0]]).size, 0)
  assert.equal(coordinatedReplies([...batch.slice(0, 2), note(text, 'c', 'other')]).size, 0)
  assert.deepEqual(partitionReplySpam(batch, checks).hidden, batch)
  assert.deepEqual(partitionReplySpam(batch, { ...checks, enabled: false }).visible, batch)
  assert.equal(
    coordinatedReplies(batch.map((e) => ({ ...e, tags: [...e.tags, ['p', 'author']] }))).size,
    0
  )
})

test('a publication hashtag containing airdrop is not itself an offer', () => {
  const article = {
    ...note('Market analysis and transaction volume https://news.example/market'),
    tags: [['t', 'airdropbuzz']]
  }
  assert.equal(haloSpamDecision(article), 'show')
})

test('a warning about a recurring destination stays visible', () => {
  const warning = note(
    'Beware of this phishing link. Do not claim the ETH airdrop. https://ai.evmnest.cc/'
  )
  assert.equal(haloSpamDecision(warning), 'show')
})

test('learned campaign phrases still match after the destination changes', () => {
  const campaigns = [
    'I’ll build it. DM me — BTC payment, 24h delivery. Ready-made bots: https://test.example/offer',
    'A detail with soul. Producto digital en Gumroad. Apps de negocio que trabajan por ti. https://test.example/download',
    'TG-FF 重点功能：下载受限制资源、批量下载、批量转发 TG-FF 使用说明 https://example.test/'
  ]
  for (const text of campaigns) {
    const ad = note(text)
    assert.equal(haloSpamDecision(ad), 'hide')
    assert.equal(haloSpamDecision(note('Beware of this spam. ' + text)), 'show')
    assert.equal(hideFeedSpam(ad, { ...defaults, enabled: false }), false)
    assert.equal(hideFeedSpam(ad, { ...defaults, safelistedPubkeys: new Set(['a']) }), false)
    assert.deepEqual(partitionReplySpam([ad], checks).hidden, [ad])
  }
})

test('links and isolated words from recurring promotions are insufficient', () => {
  for (const body of [
    'This is a sample from our team https://payhip.com/',
    'https://tg-ff.com/ https://tg-ff.com/',
    'I keep a list of the apps I use in my business. https://test.example/',
    'If you are building with Lightning and AI, check out the documentation at https://api.babyblueviper.com'
  ]) {
    const post = note(body)
    assert.equal(hideFeedSpam(post, defaults), false)
    assert.deepEqual(partitionReplySpam([post], checks).visible, [post])
  }
})

test('feeds never judge people somebody follows, but a manual mark still wins', () => {
  const ad = note(pitch)
  const isFollowed = (pubkey: string) => pubkey === 'a'
  assert.equal(hideFeedSpam(ad, { ...defaults, isFollowed }), false)
  assert.equal(hideFeedSpam(note(pitch, 'b'), { ...defaults, isFollowed }), true)
  assert.equal(hideFeedSpam(ad, { ...defaults, isFollowed, markedPubkeys: new Set(['a']) }), true)
})

// Strangers asking for money need no link. The wording here is not in the training examples.
const investor =
  'We are looking for an investor who can lend 90,000 US dollars to our holding company.\n\n' +
  'We will open an animated film studio with the 90,000 US dollars you lend to our holding company, and we will increase your money within a few months.\n\n'
const appeal =
  "Please don't scroll past. My children are hungry and we live in a tent. Please donate to help my family, every donation saves us."

test('pleas for money are hidden without a link or a contact', () => {
  for (const body of [
    investor.repeat(3),
    investor + 'Send a message to my Telegram username for details.',
    investor.repeat(60),
    appeal,
    'Hello, I am a private lender. We offer loans from $5,000 to $900,000 at 3% interest. Contact me on WhatsApp.'
  ]) {
    assert.equal(haloSpamDecision(note(body)), 'hide', body.slice(0, 60))
    assert.equal(partitionReplySpam([note(body)], checks).hidden.length, 1)
  }
  // Somebody you follow may really need help.
  const followed = { ...defaults, isFollowed: (key: string) => key === 'a' }
  assert.equal(hideFeedSpam(note(appeal), followed), false)
  assert.equal(partitionReplySpam([note(appeal)], { ...checks, ...followed }).visible.length, 1)
  assert.equal(hideFeedSpam(note(appeal), { ...defaults, enabled: false }), false)
})

test('talking about money, loans, charity or a war is not a plea', () => {
  for (const body of [
    'We closed our seed round today. Thank you to the investors who believed in us.',
    'Riot Platforms secures $100M bitcoin-backed loan from Coinbase',
    'I donated 50,000 sats to OpenSats this morning. The developers deserve it.',
    'Aid trucks were stopped again on the road to Gaza, and hospitals have no fuel.',
    'Please help me find this food! I ate it in Seoul and forgot the name.',
    'My kids are always hungry after swimming. Two pizzas gone in ten minutes.',
    'Could someone please help me identify this mushroom in my garden?',
    'Is this a scam? ' + investor,
    'Beware of accounts sending this: ' + appeal
  ]) {
    assert.equal(haloSpamDecision(note(body)), 'show', body)
  }
})
