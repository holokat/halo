// Small pieces shared by Stripes, Trail and Radio.
import { esc, av, ago, rich, clip, plain, compact, count, icon, FILTERS, ME } from './kit.js'
export const ICON = { all: 'home', talk: 'reply', photo: 'photo', quiet: 'quiet', saved: 'save' }
// Eight flat colours that carry black text. A person keeps theirs everywhere.
export const TONES = ['#ff7a5c', '#ffd84d', '#8fe388', '#6fcbff', '#b9a2ff', '#ff9fd2', 'light-dark(#d6d6d6,#f1f1f1)', '#4fdcc4']
// Handed out in the order people turn up, so neighbours never match.
const given = new Map()
export const toneOf = (pk) => {
  if (pk === ME) return 'light-dark(#d6d6d6,#f1f1f1)'
  if (!given.has(pk)) given.set(pk, TONES[(given.size * 3) % TONES.length])
  return given.get(pk)
}
export const by = (data, pk) => (pk === ME ? '<b>You</b>' : `<button data-person="${pk}">${esc(data.people[pk].name)}</button>`)
export const time = (data, at) => `<span class="num">${ago(at, data.now)}</span>`
export const nav = (cur) => FILTERS.map(([k, t]) => `<button data-filter="${k}" ${cur === k ? 'aria-current="true"' : ''} aria-label="${t}">${icon(ICON[k])}<span>${t}</span></button>`).join('')
export const re = (data, r) => `<div class="re ${r.fresh ? 'fresh' : ''}">${av(data, r.pubkey, 34)}<div><div class="nh">${by(data, r.pubkey)}${time(data, r.at)}</div>${r.quote ? `<span class="q">${esc(clip(r.quote, 140))}</span>` : ''}<div class="txt">${rich(r.text)}</div></div></div>`
export const thread = (data, n) =>
  `${n.thread.map((r) => re(data, r)).join('')}${n.replies > n.thread.length ? `<p class="beyond">${n.replies - n.thread.length} more on Nostr that this preview didn’t load</p>` : ''}${n.replies ? '' : '<p class="beyond">No replies yet. Yours would be the first.</p>'}`
export const say = (data, n, draft = '', quote = '') => {
  const who = n.pubkey === ME ? 'your note' : data.people[n.pubkey].name
  return `<form class="say" data-say="${n.id}">${quote ? `<span class="q">${esc(clip(quote, 140))}</span>` : ''}<textarea rows="1" aria-label="Reply to ${esc(who)}" placeholder="Reply to ${esc(who)}">${esc(draft)}</textarea><button class="go" aria-label="Send reply" ${draft.trim() ? '' : 'disabled'}>${icon('send')}</button></form>`
}
export const facts = (data, pk) => {
  const posts = data.postsOf(pk)
  const sum = (k) => compact(posts.reduce((a, n) => a + (n[k] || 0), 0))
  return posts.length ? `<div class="facts"><div><b>${posts.length}</b>${posts.length === 1 ? 'note' : 'notes'}</div><div><b>${sum('cheers')}</b>likes</div><div><b>${sum('sats')}</b>sats</div></div>` : ''
}
export const faces = (data, pk, size = 44, max = 12) => data.circle(pk).slice(0, max).map((k) => av(data, k, size)).join('')
export const about = (data, pk, max = 260) => { const t = data.people[pk].about; return t ? rich(clip(t, max)) : '' }
export const lead = (n, max = 160) => clip(plain(n.text), max) || count(n.imgs.length, 'photo')
