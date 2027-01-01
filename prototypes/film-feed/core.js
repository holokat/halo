// Data and note logic shared by Cinema and Quiet. No styling lives here, and nothing talks to Nostr.
export const $ = (s, r = document) => r.querySelector(s)
export const $$ = (s, r = document) => [...r.querySelectorAll(s)]
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
export const el = (html) => {
  const t = document.createElement('template')
  t.innerHTML = html.trim()
  return t.content.firstElementChild
}
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c])
export const num = (n) => n.toLocaleString('en')
export const some = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`
export const typing = (e) => e.target.closest?.('input,textarea') || e.metaKey || e.ctrlKey || e.altKey

export const ME = '5ca1ab1e'.repeat(8)

// A picture that fails to arrive gets one more try.
document.addEventListener('error', (e) => {
  const i = e.target
  if (i.tagName !== 'IMG' || i.dataset.again) return
  i.dataset.again = 1
  setTimeout(() => (i.src = i.getAttribute('src')), 400)
}, true)

export async function load() {
  const data = await (await fetch('data/snapshot.json')).json()
  const prep = (n) => {
    n.person = data.people[n.pubkey]
    n.mine = { like: false, repost: false, save: false, zap: 0 }
    n.thread ??= []
    n.imgs ??= []
    n.reposts ??= 0
    n.thread.forEach((r) => (r.person = data.people[r.pubkey]))
    n.heat = n.cheers + n.replies * 2 + n.reposts * 3 + Math.log10(1 + n.sats) * 4
    return n
  }
  data.people[ME] = { name: 'You', about: '', pic: '' }
  data.notes.forEach(prep)
  data.notes.sort((a, b) => b.at - a.at)
  data.byId = new Map(data.notes.map((n) => [n.id, n]))
  // Everything one person posted. Older posts come without their pictures and replies.
  data.postsOf = (pk) =>
    (data.activity[pk] || [])
      .map((a) => {
        if (!data.byId.has(a.id)) data.byId.set(a.id, prep({ ...a, pubkey: pk, partial: true }))
        return data.byId.get(a.id)
      })
      .concat(data.notes.filter((n) => n.pubkey === pk && !(data.activity[pk] || []).some((a) => a.id === n.id)))
      .sort((a, b) => b.at - a.at)
  data.repliesOf = (pk) =>
    data.notes.flatMap((n) => n.thread.filter((r) => r.pubkey === pk && n.pubkey !== pk).map((r) => ({ ...r, to: n })))
  return data
}

export const FILTERS = {
  home: () => true,
  talk: (n) => n.replies >= 2,
  photos: (n) => n.imgs.length > 0,
  saved: (n) => n.mine.save
}
export const matches = (n, q) => (n.text + ' ' + n.person?.name).toLowerCase().includes(q.trim().toLowerCase())
export const findPeople = (data, q) =>
  Object.entries(data.people).filter(([k, p]) => k !== ME && p.name.toLowerCase().includes(q.trim().toLowerCase()))

export const addNote = (data, text, imgs = []) => {
  const n = { id: 'me' + Date.now(), pubkey: ME, at: data.now, text, cheers: 0, replies: 0, reposts: 0, sats: 0, thread: [], imgs, heat: 0, person: data.people[ME], mine: { like: false, repost: false, save: false, zap: 0 } }
  data.notes.unshift(n)
  data.byId.set(n.id, n)
  return n
}
export const addReply = (data, n, text, quote = '') => {
  const r = { id: 'me' + Date.now(), pubkey: ME, at: data.now, text, quote, person: data.people[ME], fresh: true }
  n.thread.push(r)
  n.replies++
  return r
}
const FIELD = { like: 'cheers', repost: 'reposts' }
export const toggle = (n, k) => {
  n.mine[k] = !n.mine[k]
  if (FIELD[k]) n[FIELD[k]] += n.mine[k] ? 1 : -1
  return n.mine[k]
}
export const addSats = (n, s) => ((n.sats += s), (n.mine.zap += s))

// One line of feedback with things you can still do about it.
let timer
export function say(msg, options = []) {
  $('.say')?.remove()
  clearTimeout(timer)
  const box = el(`<div class="say" role="status"><span>${esc(msg)}</span></div>`)
  for (const [label, fn] of options) {
    const b = el(`<button>${esc(label)}</button>`)
    b.onclick = () => (box.remove(), fn())
    box.append(b)
  }
  document.body.append(box)
  timer = setTimeout(() => box.remove(), options.length ? 6000 : 3000)
}
// A zap sends 21 sats at once. The line that confirms it lets you raise the amount or take it back.
export function zap(n, done) {
  let sent = 0
  const set = (to) => {
    addSats(n, to - sent)
    sent = to
    done(to)
    if (!to) return say('Zap cancelled')
    say(`${num(to)} sats to ${n.person.name}`, [...[100, 500, 2100].filter((v) => v > to).map((v) => [num(v), () => set(v)]), ['Undo', () => set(0)]])
  }
  set(21)
}

export const ago = (at, now) => {
  const h = (now - at) / 3600
  return h < 0.02 ? 'now' : h < 1 ? `${Math.round(h * 60)}m` : h < 24 ? `${Math.round(h)}h` : `${Math.round(h / 24)}d`
}
const strip = (t) => t.replace(/https?:\/\/(?=\s|$)/g, '').replace(/:[a-z]+(_[a-z]+)*:/g, '')
export const rich = (t) =>
  esc(strip(t).trim())
    .replace(/@?(?:nostr:)?(n(?:pub|profile|event|ote)1[a-z0-9]{6})[a-z0-9]+/g, (_, k) => '@' + k + '…')
    .replace(/https?:\/\/[^\s<]+/g, (u) => {
      const c = u.replace(/^https?:\/\/(www\.)?/, '')
      return `<a href="${u}" target="_blank" rel="noopener noreferrer">${c.length > 34 ? c.slice(0, 32) + '…' : c}</a>`
    })
    .replace(/(^|\s)(#[\p{L}\d_]+)/gu, '$1<span class="tag">$2</span>')

export const paras = (t) => rich(t).split(/\n\s*\n/).map((p) => `<p>${p.trim()}</p>`).join('')
export const plain = (t) => strip(t).replace(/@?(?:nostr:)?(n(?:pub|profile|event|ote)1[a-z0-9]{6})[a-z0-9]+/g, '@$1…').replace(/https?:\/\/(www\.)?/g, '').replace(/\s+/g, ' ').trim()
export const clip = (t, max) => (t.length <= max ? t : t.slice(0, t.lastIndexOf(' ', max) > 0 ? t.lastIndexOf(' ', max) : max).replace(/[\s,.;:]+$/, '') + '…')
export const line = (n, max = 90) => clip(plain(n.text), max) || (n.imgs.length > 1 ? `${n.imgs.length} photos` : 'A photo')

export const face = (data, pk, link = true) => {
  const p = data.people[pk] || { name: '?' }
  const pic = p.pic ? `<img src="${p.pic}" alt="" loading="lazy" draggable="false">` : `<i>${esc([...p.name][0].toUpperCase())}</i>`
  return link && pk !== ME
    ? `<button class="face" data-person="${pk}" aria-label="${esc(p.name)}’s profile">${pic}</button>`
    : `<span class="face">${pic}</span>`
}
