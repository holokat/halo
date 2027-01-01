import { murmurHash3, preprocessNSpamText, structuralFeatures } from './nspam'

export type SpamInput = { content: string; tags: readonly (readonly string[])[] }

// Fold visually similar letters only in words that mix Latin with another alphabet.
const lookalikes: Record<string, string> = {
  а: 'a',
  в: 'b',
  с: 'c',
  е: 'e',
  н: 'h',
  і: 'i',
  ј: 'j',
  к: 'k',
  м: 'm',
  о: 'o',
  р: 'p',
  ѕ: 's',
  т: 't',
  у: 'y',
  х: 'x',
  α: 'a',
  ε: 'e',
  ι: 'i',
  κ: 'k',
  ο: 'o',
  ρ: 'p',
  τ: 't',
  υ: 'u',
  χ: 'x',
  Ꮪ: 's',
  Ꭺ: 'a',
  Ᏼ: 'b',
  Ꮶ: 'k',
  Ꮲ: 'p',
  Ꭲ: 't',
  Ꭹ: 'y'
}
function foldMixedWord(word: string) {
  return /[a-z]/u.test(word) &&
    /[\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Cherokee}]/u.test(word)
    ? word.replace(
        /[\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Cherokee}]/gu,
        (letter) => lookalikes[letter] ?? letter
      )
    : word
}

// The first 17 columns match nspam. Keep the following IDs stable when exporting trees.
export const Signal = {
  urls: 2,
  offer: 32,
  crypto: 33,
  action: 34,
  profit: 35,
  urgency: 36,
  contact: 37,
  warning: 38,
  ticker: 39,
  gambling: 40,
  adult: 41,
  sales: 42,
  recovery: 43,
  dust: 44,
  reward: 45,
  count: 64,
  blob: 65,
  json: 66,
  link: 67,
  trading: 68,
  mixed: 69,
  bareReply: 70,
  offerTag: 71,
  paidOutreach: 72,
  casinoReview: 73
} as const

const signals = [
  /\b(?:air[ -]?drop|presale|pre-sale|minting|giveaway|allocation|whitelist|token sale|free (?:eth|sol|btc|usdt|sats|coins?|tokens?))\b|空投|エアドロ|аирдроп/u,
  /\b(?:eth|ethereum|sol|solana|usdt|usdc|btc|crypto|tokens?|wallets?|defi|nft|metamask|web3|bnb|trx|xrp|erc20|altcoin|memecoin|bitcoin)\b|加密|钱包|錢包|крипт/u,
  /\b(?:claim|verify|collect|register|join|connect|activate|eligible|eligibility|participate|redeem|apply now|sign up|check yours|unlock|click|tap|sweep|grab)\b|领取|領取|獲得|получи/u,
  /\b(?:profit|returns?|roi|guaranteed|double|earn|passive income|yield|trading|invest(?:ment)?|signals?|equity|payout|profits|pump)\b|收益|прибыл/u,
  /\b(?:expires?|today only|hurry|act now|limited|urgent|last chance|ends?|closes?|first \d+|don't miss|before it's too late|spots? left)\b/u,
  /\b(?:dm|message me|inbox|contact|telegram|whatsapp|support team|send me|reach out|private chat|text me)\b|t\.me\/|wa\.me\//u,
  /\b(?:scams?|scammers?|phishing|fraud|warning|warn|beware|avoid|reported|reporting|impersonating|do not|don't click|spam|malicious|fake|stolen|never send|drainer)\b|詐騙|诈骗|詐欺|мошенн/u,
  /(?:\$[a-z]{2,10}\b|\b\d{2,}x\b|\b\d+(?:\.\d+)?\s*(?:%|eth|btc|usdt|sol|bnb)\b)/u,
  /\b(?:casino|jackpot|betting|spins|sportsbook|slots|bonus|roulette|bookmaker)\b/u,
  /\b(?:adult|xxx|camgirls?|nsfw|hookup|singles|sexy|nudes?|dating|onlyfans|porn|escort)\b/u,
  /\b(?:followers|subscribers|likes|retweets|traffic|backlinks|seo|boost your|buy now|order now|discount|promo code)\b/u,
  /\b(?:seed phrase|recovery phrase|private key|validate|synchroni[sz]e|rectify|support desk|recovery expert|recover your|suspended)\b/u,
  /\b(?:dust|leftovers|forgotten|unclaimed|approvals?|swept|sitting in|old wallet|unused|scanner)\b/u,
  /\b(?:free|reward|rewards|prize|win|won|gift|congratulations|winner|bonus|cashback|lucky)\b|免费|免費|бесплат/u
]

// Shared by the offline trainer and browser. No pubkeys, follower counts or event IDs.
export function haloSpamFeatures({ content, tags }: SpamInput) {
  const raw = content.slice(0, 4096)
  const { text } = preprocessNSpamText(raw)
  const features = new Map<number, number>()
  const structural = structuralFeatures({ content: raw, tags: tags.slice(0, 256), createdAt: 0 })
  structural.forEach((value, i) => {
    if (value) features.set(i, value)
  })
  const prose = text
    .replace(/https?:\/\/\S+|(?:nostr:)?(?:nprofile|npub|nevent|note|naddr)1[a-z0-9]+/gu, ' ')
    .replace(/[\p{L}]+/gu, foldMixedWord)
  let hits = 0
  signals.forEach((pattern, i) => {
    if (pattern.test(prose)) {
      features.set(Signal.offer + i, 1)
      if (Signal.offer + i !== Signal.warning) hits++
    }
  })
  if (hits) features.set(Signal.count, hits)
  if (/^[a-z0-9+/]{180,}={0,2}$/iu.test(text)) features.set(Signal.blob, 1)
  if (/^\{".{1,100}":/u.test(text)) features.set(Signal.json, 1)
  if (
    /(?:https?:\/\/|www\.|t\.me\/|[a-z0-9-]+\.(?:com|cc|xyz|io|net|org|app|top|vip|win|site|online|link|info)\b)/u.test(
      text
    )
  )
    features.set(Signal.link, 1)
  if (
    /\b(?:memecoin|memecoins|pre-buy|pumpfun|pump\.fun|rug (?:block|shield)|trading signal|market cap|live positions|entry price|ca:|vip signals|token launch|tokens? sitting)\b/u.test(
      prose
    )
  )
    features.set(Signal.trading, 1)
  if (
    /[\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Cherokee}][a-z]|[a-z][\p{Script=Cyrillic}\p{Script=Greek}\p{Script=Cherokee}]/u.test(
      text
    )
  )
    features.set(Signal.mixed, 1)
  if (tags.length === 1 && tags[0][0] === 'e') features.set(Signal.bareReply, 1)
  if (
    tags
      .slice(0, 64)
      .some(
        ([k, v]) =>
          k === 't' &&
          /(?:airdrop(?:s|season)?|token.?sales?|presales?)$/iu.test(
            typeof v === 'string' ? v.slice(0, 64) : ''
          )
      )
  )
    features.set(Signal.offerTag, 1)
  if (
    /\bescrow.first\b/u.test(text) &&
    /\b(?:usdc|usdt)\b/u.test(text) &&
    /\b(?:intros|free sample|pay only|commission)\b/u.test(text)
  )
    features.set(Signal.paidOutreach, 1)
  if (
    /reference:\s*https?:\/\/\S+\s*$/u.test(text) &&
    /casino|slots?|betting|poker|jackpot|roulette|wager|kasyno|spielautomat/u.test(text)
  )
    features.set(Signal.casinoReview, 1)
  const add = (term: string) => features.set(128 + ((murmurHash3(term) >>> 0) % 16777216), 1)
  for (const [, host] of text.matchAll(/https?:\/\/([^/\s]+)/gu)) {
    add('host ' + host.replace(/\d+/gu, '0'))
  }
  const words = (prose.match(/[\p{L}\p{N}_]{2,40}/gu) ?? []).slice(0, 220)
  let prev = ''
  for (const token of words) {
    const word = token.replace(/\d+/gu, '0')
    add(word)
    if (prev) add(prev + ' ' + word)
    prev = word
  }
  return features
}
