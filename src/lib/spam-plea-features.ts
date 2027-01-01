import { Signal, haloSpamFeatures, type SpamInput } from './halo-spam-features'

// Strangers asking for money: loans, investors, prize funds and donations. They rarely carry
// a link, so the promotion model has little to go on. These signs are only read here.
// The IDs sit between the promotion signals and the hashed terms. Keep them stable.
export const Plea = { solicitation: 90, money: 91, repetition: 92, appeal: 93 } as const

const READ_LENGTH = 4096
const READ_END = 1024

/** What is read of a note: all of it, or the beginning and the end, where a long pitch says how to pay. */
export function readNote(content: string) {
  return content.length <= READ_LENGTH
    ? content
    : content.slice(0, READ_LENGTH - READ_END - 1) + '\n' + content.slice(-READ_END)
}

// Asking strangers to lend or invest, offering them loans, or promising them a fund.
// Each needs the request itself, because people talk about loans and investors all day.
const solicitations = [
  /\b(?:looking for|seeking|searching for|in search of|need|want)\b[^.!?\n]{0,70}\b(?:investors?|lenders?|financiers?|(?:can|could|will|to|who) (?:lend|loan|invest|finance))\b/u,
  /\b(?:lend|lending|lent|loan|invest|invests|invested|investing)\b[^.!?\n]{0,60}\b(?:to|in|into|with) (?:our|my|us)\b/u,
  /\b(?:we|i) (?:offer|give|provide|lend|grant|give out)\b[^.!?\n]{0,50}(?:\bloans?\b|%)|\b(?:loan offer|loans? (?:available|up to|from [$€£\d])|private lender|need (?:a|an urgent) loan)\b/u,
  /\b(?:next of kin|beneficiary|transfer the sum|compensation payment|grant of [^.!?\n]{1,30} approved|release of (?:the|your) funds?)\b/u,
  /\b(?:invest|deposit|start with)\b[^.!?\n]{0,30}\d[^.!?\n]{0,50}\b(?:earn|get|receive|make|return)\b|\b(?:earn|make)\b[^.!?\n]{0,30}\d[^.!?\n]{0,20}\b(?:daily|weekly|every (?:day|week)|a (?:day|week))\b/u,
  /(?:borç ver|yatırım yapa|yatırımcı arı)|\b(?:busc\p{L}+|procur\p{L}+|cerc\p{L}+|cherch\p{L}+|such\p{L}+)\b[^.!?\n]{0,40}\b(?:inversion?ist\p{L}*|inversor\p{L}*|investidor\p{L}*|investitor\p{L}*|investisseur\p{L}*|investor\p{L}*)|ищ[уе]м? инвестор|寻找[^。\n]{0,20}投资/u,
  /\b(?:ofre\p{L}+|oferec\p{L}+|offro|offre de|vergeben)\b[^.!?\n]{0,20}(?:préstamo|empréstimo|prestit|prêt|kredit)|выда[её]м? (?:займ|кредит)|提供[^。\n]{0,20}贷款/u
]
const money =
  /[$€£₺]\s?\d[\d.,]*|\b\d[\d.,]*\s?k?\s?(?:us dollars?|dollars?|usd|euros?|eur|pounds?|gbp|lira|tl|dólares|dollari|dólar)\b|\d[\d.,]*\s?(?:доллар|евро|рубл|美元|欧元)/u

// Strangers pleading for donations. What matters is the plea, never the place or the cause.
// "Help me" is not one: it needs a request for donations, or hardship told in the first person.
const donation =
  /\b(?:please|pls|kindly|beg|begging|implore|need|urge|urgently|could you|can you|hope|help|if you can|without|received?|only|any|every|each|small|last|no|your|new|first|single) (?:\p{L}+[ ,]+){0,7}donat(?:e|es|ions?|ing)\b|\bdonate (?:and|or|to|if|here|now|any|even|please|what)\b|\bdonations? (?:link|today|helps?|means|can|will|stopped|for my|for our)\b|\b(?:gofundme|gofund\.me|chuffed(?:\.org)?|(?:my|our) (?:campaign|fundraiser|gfm))\b|\b(?:asking for|send (?:me|us)|spare|i need|we need) (?:\p{L}+ ){0,2}(?:sats|zaps|money|donations)\b/u
const ask =
  /\b(?:please|pls|help|donat\p{L}*|support|beg|begging|implore|urgent|urgently|scroll past|ignore (?:me|us|my)|only hope|share my|sharing my|kind hearts?|campaign)\b/u
const hardship =
  /\b(?:(?:i|we|my|our|us|me|family|children|kids) (?:\p{L}+[ ,']+){0,9}(?:hungry|hunger|starving|starvation|homeless|tents?|displaced|flour|medicines?|medication|surgery|evict\p{L}*|rent|survive|survival|famine|blankets|bombing|bombs?|injured|paralyzed|orphans?|widow|rubble|food|clean water|dying|shelter|treatment|debts?|loans))\b/u
const appeals = [
  donation,
  /(?:cualquier donación|donen y|ayud[ea]n? a mi familia|qualquer doação|ajudem a minha|chaque don |aidez ma famille|jede spende|helft meiner|любое пожертвование|помогите моей семье|her bağış|aileme yardım|ساعدوا عائلتي|تبرع|任何捐款|帮帮我的家人)/u
]
const dependents =
  /\b(?:my|our|for my|i have) (?:\p{L}+ ){0,3}(?:family|children|kids|daughters?|sons?|mother|father|mom|dad|siblings|sisters?|brothers?|wife|husband|baby|girl|boy|campaign)\b/u
const pressure =
  /\b(?:scroll past|scroll away|don.?t (?:ignore|leave) (?:me|us|my)|stand with (?:me|us|my)|i beg you|i.?m begging|only hope|hear my|(?:desperately|urgently) need|please help (?:me|us|my))\b/u
const isAppeal = (text: string) =>
  appeals.some((pattern) => pattern.test(text)) ||
  (hardship.test(text) && ask.test(text)) ||
  (dependents.test(text) && (pressure.test(text) || (ask.test(text) && money.test(text))))

/** How much of a note says again what it already said, from 0 to 1. */
function repetition(words: string[]) {
  if (words.length < 40) return 0
  const said = new Set<string>()
  let again = 0
  for (let i = 3; i < words.length; i++) {
    const phrase = words[i - 3] + ' ' + words[i - 2] + ' ' + words[i - 1] + ' ' + words[i]
    if (said.has(phrase)) again++
    else said.add(phrase)
  }
  return again / (words.length - 3)
}

/** The signs of a plea, or nothing when the note does not ask for money. */
export function pleaFeatures({ content, tags }: SpamInput) {
  const raw = readNote(content)
  const prose = raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/https?:\/\/\S+/gu, ' ')
  const solicits = solicitations.some((pattern) => pattern.test(prose))
  const appealing = isAppeal(prose)
  if (!solicits && !appealing) return
  const features = haloSpamFeatures({ content: raw.slice(-READ_LENGTH), tags })
  if (solicits) features.set(Plea.solicitation, 1)
  if (appealing) features.set(Plea.appeal, 1)
  if (money.test(prose)) features.set(Plea.money, 1)
  const again = repetition(prose.match(/[\p{L}\p{N}_]{2,40}/gu) ?? [])
  if (again) features.set(Plea.repetition, again)
  return features
}

/** A request to strangers needs an amount, a contact or the same words over and over. */
export function isPlea(features: ReadonlyMap<number, number>) {
  return (
    features.has(Plea.appeal) ||
    features.has(Plea.money) ||
    features.has(Signal.contact) ||
    (features.get(Plea.repetition) ?? 0) >= 0.2
  )
}
