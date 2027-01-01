// Shared by the dark feeds. Nothing here talks to Nostr.
import { LOGOS, mark, paintLogo, setLogo } from './logos.js'
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
export const $ = (s, r = document) => r.querySelector(s)
export const $$ = (s, r = document) => [...r.querySelectorAll(s)]
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const ease = 'cubic-bezier(.2,.8,.2,1)'
export function el(html) {
  const t = document.createElement('template')
  t.innerHTML = html.trim()
  return t.content.firstElementChild
}
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c])
export const count = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`
export const compact = (n) => (n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.0', '') + 'k' : String(n))

const P = {
  like: '<path d="M12 20S3.5 15.2 3.5 9.1A4.6 4.6 0 0 1 12 6.6a4.6 4.6 0 0 1 8.500 2.500C20.500 15.200 12 20 12 20Z"/>',
  reply: '<path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v7a2.500 2.500 0 0 1-2.500 2.500H11l-4.500 4v-4A2.500 2.500 0 0 1 4 13.500Z"/>',
  repost: '<path d="M4 11V9a3 3 0 0 1 3-3h12m-3-3 3 3-3 3M20 13v2a3 3 0 0 1-3 3H5m3 3-3-3 3-3"/>',
  zap: '<path d="M13 3 5 13.500h6L10.500 21 19 10.500h-6Z"/>',
  save: '<path d="M6.500 4h11v16L12 15.800 6.500 20Z"/>',
  done: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  search: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4 4"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  back: '<path d="M14.500 5.500 8 12l6.500 6.500"/>',
  next: '<path d="M9.500 5.500 16 12l-6.500 6.500"/>',
  pen: '<path d="M4.500 19.500 5.500 15 15.800 4.700a2 2 0 0 1 2.800 0l.7.7a2 2 0 0 1 0 2.800L9 18.500Z"/>',
  send: '<path d="M12 19V5.500M6 11.500l6-6 6 6"/>',
  home: '<path d="M4.500 10.500 12 4.500l7.500 6V19a1 1 0 0 1-1 1h-13a1 1 0 0 1-1-1ZM9.500 20v-6h5v6"/>',
  photo: '<rect x="4" y="5" width="16" height="14" rx="2.500"/><path d="m4.500 16.500 4.500-4 3.500 3 3-2.500 4 3.500"/><circle cx="14.500" cy="9.500" r="1.200"/>',
  quiet: '<path d="M4 6.500A2.500 2.500 0 0 1 6.500 4h11A2.500 2.500 0 0 1 20 6.500v7a2.500 2.500 0 0 1-2.500 2.500H11l-4.500 4v-4A2.500 2.500 0 0 1 4 13.500Z" stroke-dasharray="3 3.200"/>',
  feed: '<path d="M4.500 6.500h15M4.500 12h15M4.500 17.500h9"/>',
  board: '<rect x="4" y="4" width="7" height="9" rx="1.800"/><rect x="13.500" y="4" width="6.500" height="5.500" rx="1.800"/><rect x="4" y="15.500" width="7" height="4.500" rx="1.800"/><rect x="13.500" y="12" width="6.500" height="8" rx="1.800"/>',
  dense: '<path d="M4.500 5.500h15M4.500 9.800h15M4.500 14.200h15M4.500 18.500h15"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>',
  play: '<path d="M8 5.200v13.600L19 12Z" fill="currentColor"/>',
  pause: '<path d="M8.500 5.500v13M15.500 5.500v13" stroke-width="3.200"/>',
  ahead: '<path d="M6 6v12l8.500-6Z" fill="currentColor"/><path d="M18 6v12"/>',
  again: '<path d="M18 6v12l-8.500-6Z" fill="currentColor"/><path d="M6 6v12"/>',
  voice: '<path d="M4.500 9.500v5h3.500l4.500 4v-13L8 9.500ZM16 9a4.500 4.500 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11"/>',
  hush: '<path d="M4.500 9.500v5h3.500l4.500 4v-13L8 9.500ZM16.500 9.500l5 5M21.500 9.500l-5 5"/>',
  plus: '<path d="M12 5.500v13M5.500 12h13"/>',
  chev: '<path d="m7 10 5 5 5-5"/>',
  only: '<circle cx="12" cy="8.500" r="3.800"/><path d="M5 20c.6-4 3.400-6 7-6s6.400 2 7 6"/>',
  quote: '<path d="M5 17V11.500C5 8.500 6.500 7 9 6.500M14 17v-5.500c0-3 1.500-4.500 4-5M5 12h4.500v5H5M14 12h4.500v5H14"/>'
}
export const icon = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`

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
    n.kind = kindOf(n)
    n.heat = n.cheers + n.replies * 2 + n.reposts * 3 + Math.log10(1 + n.sats) * 4
    return n
  }
  data.notes.forEach(prep)
  data.byId = new Map(data.notes.map((n) => [n.id, n]))
  // Older posts by the same people, from their activity. These carry no replies or pictures.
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
  // Who actually answers whom, inside this snapshot.
  data.circle = (pk) => {
    const c = new Map()
    const add = (k) => k !== pk && k !== ME && c.set(k, (c.get(k) || 0) + 1)
    data.notes.forEach((n) => {
      if (n.pubkey === pk) n.thread.forEach((r) => add(r.pubkey))
      else if (n.thread.some((r) => r.pubkey === pk)) add(n.pubkey)
    })
    return [...c].sort((a, b) => b[1] - a[1]).map(([k]) => k)
  }
  data.people[ME] = { name: 'You', about: '', pic: '' }
  return data
}
export const ME = '5ca1ab1e'.repeat(8)

function kindOf(n) {
  const t = n.text.trim()
  if (/^(gm|gn|good (morning|night))\b/i.test(t) && t.length < 24) return 'hello'
  if (n.replies >= 3) return 'talk'
  if (t.length > 280) return 'read'
  if (n.imgs.length) return 'photo'
  return 'short'
}
export const newNote = (data, text) => {
  const n = { id: 'me' + Date.now(), pubkey: ME, at: data.now, text, cheers: 0, replies: 0, reposts: 0, sats: 0, thread: [], imgs: [], heat: 0, kind: 'short', person: data.people[ME], mine: { like: false, repost: false, save: false, zap: 0 } }
  data.notes.unshift(n)
  data.byId.set(n.id, n)
  return n
}
export function addReply(data, n, text, quote = '') {
  n.thread.push({ id: 'me' + Date.now(), pubkey: ME, at: data.now, text, quote, person: data.people[ME], fresh: true })
  n.replies++
  paint(n)
}

export const ago = (at, now) => {
  const h = (now - at) / 3600
  if (h < 0.02) return 'now'
  if (h < 1) return `${Math.round(h * 60)}m`
  if (h < 24) return `${Math.round(h)}h`
  return `${Math.round(h / 24)}d`
}
export const stamp = (at) => new Date(at * 1000).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })
const strip = (t) => t.replace(/https?:\/\/(?=\s|$)/g, '').replace(/:[a-z]+(_[a-z]+)*:/g, '')
export const rich = (t) =>
  esc(strip(t).trim())
    .replace(/@?(?:nostr:)?(n(?:pub|profile|event|ote)1[a-z0-9]{6})[a-z0-9]+/g, (_, k) => '@' + k + '…')
    .replace(/https?:\/\/[^\s<]+/g, (u) => {
      const c = u.replace(/^https?:\/\/(www\.)?/, '')
      return `<a href="${u}" target="_blank" rel="noopener noreferrer">${c.length > 38 ? c.slice(0, 36) + '…' : c}</a>`
    })
    .replace(/(^|\s)(#[\p{L}\d_]+)/gu, '$1<b class="tag">$2</b>')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/\n/g, '<br>')
export const plain = (t) => strip(t).replace(/https?:\/\/(www\.)?/g, '').replace(/\s+/g, ' ').trim()
export const clip = (t, max) => (t.length <= max ? t : t.slice(0, t.lastIndexOf(' ', max) > 0 ? t.lastIndexOf(' ', max) : max).replace(/[\s,.;:]+$/, '') + '…')
export const summary = (n, max = 120) => clip(plain(n.text), max) || (n.imgs.length > 1 ? `${n.imgs.length} photos` : 'Photo')
export const headline = (n, max = 80) => {
  const t = plain(n.text)
  if (!t) return summary(n)
  return clip((t.match(/^.{36,}?[.!?](?=\s|$)/)?.[0] || t).replace(/\.$/, ''), max)
}
export const matches = (n, q) => !q || (n.text + ' ' + n.person?.name).toLowerCase().includes(q.toLowerCase())
export const img = (i, cls = '') => `<img class="${cls}" src="${i.src}" width="${i.w}" height="${i.h}" alt="Photo attached to this note" loading="lazy" draggable="false">`

export const hueOf = (pk) => Math.round((parseInt(pk.slice(8, 12), 16) / 65535) * 360)
export function av(data, pk, size = 40, { link = true, cls = '' } = {}) {
  const p = data.people[pk] || { name: '?' }
  const pic = p.pic ? `<img src="${p.pic}" alt="" loading="lazy" draggable="false">` : `<span style="--h:${hueOf(pk)}">${esc([...p.name][0].toUpperCase())}</span>`
  return link && pk !== ME
    ? `<button class="av ${cls}" style="--s:${size}px" data-person="${pk}" aria-label="Open ${esc(p.name)}’s profile">${pic}</button>`
    : `<span class="av ${cls}" style="--s:${size}px">${pic}</span>`
}

// ------------------------------------------------------------ note actions
const NUM = { like: 'cheers', reply: 'replies', repost: 'reposts', zap: 'sats' }
const LABEL = { like: 'Like', reply: 'Reply', repost: 'Repost', zap: 'Zap 21 sats, or hold and slide to choose an amount', save: 'Save' }
const TIP = { ...LABEL, zap: 'Zap 21 sats. Hold and slide for more' }
export const acts = (n, keys = ['reply', 'like', 'repost', 'zap', 'save']) =>
  `<div class="acts" data-acts="${n.id}">${keys
    .map((k) => {
      const v = NUM[k] ? n[NUM[k]] : 0
      const on = k === 'zap' ? n.mine.zap > 0 : n.mine[k]
      return `<button class="act" data-act="${k}" ${k === 'reply' ? '' : `aria-pressed="${!!on}"`} aria-label="${LABEL[k]}${v ? `, ${v} so far` : ''}" title="${TIP[k]}">${icon(k)}<span class="n">${v ? compact(v) : ''}</span></button>`
    })
    .join('')}</div>`
export function paint(n, popped) {
  $$(`[data-acts="${n.id}"]`).forEach((box) => {
    const keys = $$('[data-act]', box).map((b) => b.dataset.act)
    const had = box.contains(document.activeElement) && document.activeElement.dataset.act
    const next = el(acts(n, keys))
    box.replaceWith(next)
    if (popped) $(`[data-act=${popped}]`, next)?.classList.add('pop')
    if (had) $(`[data-act=${had}]`, next).focus({ preventScroll: true })
  })
}
const STEPS = [21, 50, 100, 210, 500, 1000, 2100, 5000, 10000, 21000]
export function zap(n, sats) {
  n.sats += sats
  n.mine.zap += sats
  paint(n, 'zap')
  toast(`${sats.toLocaleString('en')} sats to ${n.person.name}`, () => {
    n.sats -= sats
    n.mine.zap -= sats
    paint(n)
  })
}
export function act(data, n, k) {
  if (k === 'zap') return zap(n, 21)
  n.mine[k] = !n.mine[k]
  if (NUM[k]) n[NUM[k]] += n.mine[k] ? 1 : -1
  paint(n, n.mine[k] ? k : '')
  if (k === 'repost') toast(n.mine[k] ? 'Reposted' : 'Repost removed', () => act(data, n, k))
  if (k === 'save') toast(n.mine[k] ? 'Saved for later' : 'Removed from saved')
}
export function wire(data, { onReply, onPerson, onSave }) {
  document.addEventListener('click', (e) => {
    const p = e.target.closest('[data-person]')
    if (p) {
      e.preventDefault()
      e.stopPropagation()
      return onPerson(p.dataset.person)
    }
    const b = e.target.closest('[data-act]')
    if (!b) return
    e.stopPropagation()
    const n = data.byId.get(b.closest('[data-acts]').dataset.acts)
    const k = b.dataset.act
    if (k === 'reply') return onReply(n)
    if (k === 'zap' && e.detail) return // pointer path below
    act(data, n, k)
    if (k === 'save') onSave?.(n)
  }, true)
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-act=zap]')
    if (!b || e.button) return
    e.preventDefault()
    const n = data.byId.get(b.closest('[data-acts]').dataset.acts)
    b.setPointerCapture(e.pointerId)
    const r = b.getBoundingClientRect()
    const x0 = e.clientX
    let i = 0
    let box
    const show = () => {
      if (box) return
      box = el(`<div class="zapper" role="status"><b></b><div class="scale"><div class="move">${STEPS.map((_, j) => `<i class="${j % 5 ? '' : 'big'}" style="margin-left:${j * 24 - 1}px"></i>`).join('')}</div></div></div>`)
      document.body.append(box)
      box.style.left = clamp(r.left + r.width / 2 - 132, 12, innerWidth - 276) + 'px'
      box.style.top = (r.top > 130 ? r.top - 106 : r.bottom + 10) + 'px'
      set()
    }
    const set = () => {
      $('b', box).textContent = STEPS[i].toLocaleString('en') + ' sats'
      $('.move', box).style.transform = `translateX(${-i * 24}px)`
    }
    const t = setTimeout(show, 260)
    const move = (ev) => {
      const j = clamp(Math.round((ev.clientX - x0) / 22), 0, STEPS.length - 1)
      if (Math.abs(ev.clientX - x0) > 8) show()
      if (j !== i) (i = j, box && set())
    }
    const end = (ev) => {
      clearTimeout(t)
      box?.remove()
      b.removeEventListener('pointermove', move)
      b.removeEventListener('pointerup', end)
      b.removeEventListener('pointercancel', end)
      if (ev.type === 'pointerup') zap(n, STEPS[i])
    }
    b.addEventListener('pointermove', move)
    b.addEventListener('pointerup', end)
    b.addEventListener('pointercancel', end)
  })
}

let tt
export function toast(msg, undo) {
  $('.toast')?.remove()
  clearTimeout(tt)
  const t = el(`<div class="toast" role="status"><span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}</div>`)
  if (undo) $('button', t).onclick = () => (t.remove(), undo())
  document.body.append(t)
  tt = setTimeout(() => t.remove(), 4500)
}

// Select any words in a note to answer exactly those words.
export function quoteOnSelect(cb) {
  let chip
  const clear = () => (chip?.remove(), (chip = null))
  document.addEventListener('pointerup', () =>
    setTimeout(() => {
      const s = getSelection()
      const t = s.toString().trim()
      const host = s.anchorNode?.parentElement?.closest('[data-quote]')
      clear()
      // A triple click ends just past the paragraph, so compare the words as well.
      const flat = (x) => x.replace(/\s+/g, ' ')
      if (t.length < 3 || !host || !(host.contains(s.focusNode) || flat(host.innerText).includes(flat(t)))) return
      const r = s.getRangeAt(0).getBoundingClientRect()
      chip = el(`<button class="quoter">${icon('quote')}Reply to this</button>`)
      chip.style.left = clamp(r.left + r.width / 2, 90, innerWidth - 90) + scrollX + 'px'
      chip.style.top = r.top + scrollY - 8 + 'px'
      chip.onpointerdown = (e) => e.preventDefault()
      chip.onclick = () => {
        clear()
        s.removeAllRanges()
        cb(host.dataset.quote, t)
      }
      document.body.append(chip)
    })
  )
  document.addEventListener('selectionchange', () => getSelection().isCollapsed && clear())
  document.addEventListener('scroll', clear, true)
}

export const typing = (e) => e.target.closest?.('input,textarea') || e.metaKey || e.ctrlKey || e.altKey
export const grow = (t) => {
  t.style.height = 'auto'
  t.style.height = Math.min(t.scrollHeight, innerHeight * 0.4) + 'px'
}

export const setTheme = (t) => {
  document.documentElement.dataset.theme = t
  localStorage.setItem('halo-dark-theme', t)
  dispatchEvent(new Event('halo-look'))
}
export const theme = () => document.documentElement.dataset.theme
export const flipTheme = () => setTheme(theme() === 'dark' ? 'light' : 'dark')
export function compareStrip(current) {
  const root = document.documentElement.dataset
  root.theme = localStorage.getItem('halo-dark-theme') || 'dark'
  root.accent = localStorage.getItem('halo-accent') || (current === 'skyline' ? 'ice' : 'ember')
  const pages = [['index', 'Overview'], ['stripes', 'Stripes'], ['trail', 'Trail'], ['radio', 'Radio'], ['dial', 'Dial'], ['orbit', 'Orbit'], ['skyline', 'Skyline']]
  const s = el(`<nav class="strip" aria-label="Compare directions">${pages.map(([k, t]) => `<a href="${k}.html" ${k === current ? 'aria-current="page"' : ''}>${t}</a>`).join('')}<div role="group" aria-label="Try a colour">${['ember', 'ice', 'lilac', 'gold'].map((a) => `<button class="sw ${a}" data-accent-pick="${a}" aria-label="Use ${a}" title="${a[0].toUpperCase() + a.slice(1)}"></button>`).join('')}</div><div role="group" aria-label="Try a logo">${Object.keys(LOGOS).map((k) => `<button data-pick-logo="${k}" title="${LOGOS[k].name}" aria-label="Use the ${LOGOS[k].name} logo">${mark(k, 16)}</button>`).join('')}</div></nav>`)
  document.body.prepend(s)
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick-logo]')
    if (b) setLogo(b.dataset.pickLogo)
    const c = e.target.closest('[data-accent-pick]')
    if (c) {
      localStorage.setItem('halo-accent', (root.accent = c.dataset.accentPick))
      paintLogo()
      dispatchEvent(new Event('halo-look'))
    }
  })
  paintLogo()
}

// ------------------------------------------------------------ lists
export const FILTERS = [
  ['all', 'Home', () => true],
  ['talk', 'Conversations', (n) => n.replies >= 3],
  ['photo', 'Photos', (n) => n.imgs.length > 0],
  ['quiet', 'Unanswered', (n) => !n.replies && n.pubkey !== ME && n.text.trim().length > 12],
  ['saved', 'Saved', (n) => n.mine.save]
]
export const SORTS = [['latest', 'Latest'], ['busy', 'Most replies'], ['zaps', 'Most zapped']]
export const pick = (data, filter, sort) =>
  data.notes
    .filter(FILTERS.find((f) => f[0] === filter)[2])
    .sort({ latest: (a, b) => b.at - a.at, busy: (a, b) => b.replies - a.replies || b.at - a.at, zaps: (a, b) => b.sats - a.sats || b.at - a.at }[sort])
export const newFaces = (data, max) => {
  const known = new Set(data.notes.map((n) => n.pubkey))
  const tally = {}
  data.notes.forEach((n) => n.thread.forEach((r) => !known.has(r.pubkey) && r.pubkey !== ME && (tally[r.pubkey] = (tally[r.pubkey] || 0) + 1)))
  return Object.keys(tally).sort((a, b) => tally[b] - tally[a] || !!data.people[b].pic - !!data.people[a].pic).slice(0, max)
}

// ------------------------------------------------------------ command menu
export function palette(data, { commands, onNote, onPerson }) {
  let box
  const posts = {}
  data.notes.forEach((n) => (posts[n.pubkey] = (posts[n.pubkey] || 0) + 1))
  const people = Object.keys(data.people).filter((k) => k !== ME).sort((a, b) => (posts[b] || 0) - (posts[a] || 0))
  const shut = () => {
    if (!box) return
    box.remove()
    box = null
    back?.focus?.({ preventScroll: true })
  }
  let back, items
  const show = () => {
    if (box) return
    back = document.activeElement
    box = el(`<div class="pal"><div class="palbox" role="dialog" aria-modal="true" aria-label="Search and commands"><label>${icon('search')}<input type="text" role="combobox" aria-expanded="true" aria-controls="pallist" aria-label="Search notes, people and commands" placeholder="Search notes, people and commands" autocomplete="off" spellcheck="false"></label><div id="pallist" role="listbox"></div></div></div>`)
    document.body.append(box)
    const input = $('input', box)
    const fill = () => {
      const q = input.value.trim().toLowerCase()
      const cs = commands().filter((c) => !q || c.label.toLowerCase().includes(q)).slice(0, q ? 4 : 14)
      const ps = people.filter((k) => !q || data.people[k].name.toLowerCase().includes(q)).slice(0, q ? 5 : 4)
      const ns = q ? data.notes.filter((n) => matches(n, q)).slice(0, 7) : []
      items = []
      const row = (run, inner) => `<button role="option" tabindex="-1" id="o${items.push(run) - 1}">${inner}</button>`
      const hit = (t) => {
        const i = t.toLowerCase().indexOf(q)
        return q && i >= 0 ? esc(t.slice(0, i)) + `<mark>${esc(t.slice(i, i + q.length))}</mark>` + esc(t.slice(i + q.length)) : esc(t)
      }
      const around = (n) => {
        const t = plain(n.text) || summary(n)
        const i = t.toLowerCase().indexOf(q)
        return hit(clip(i > 60 ? '…' + t.slice(t.indexOf(' ', i - 40) + 1) : t, 100))
      }
      const group = (t, rows) => (rows.length ? `<h3>${t}</h3>${rows.join('')}` : '')
      const P = () => group('People', ps.map((k) => row(() => onPerson(k), `${av(data, k, 24, { link: false })}<span>${hit(data.people[k].name)}</span>${posts[k] ? `<em>${count(posts[k], 'note')}</em>` : ''}`)))
      const N = () => group('Notes', ns.map((n) => row(() => onNote(n), `${av(data, n.pubkey, 24, { link: false })}<span>${around(n)}</span><em>${ago(n.at, data.now)}</em>`)))
      const C = () => group('Commands', cs.map((c) => row(c.run, `${icon(c.icon || 'next')}<span>${hit(c.label)}</span>${c.key ? `<kbd>${c.key}</kbd>` : ''}`)))
      $('#pallist', box).innerHTML = (q ? P() + C() + N() : C() + P()) || '<p>Nothing matches that.</p>'
      go(0)
    }
    let at = 0
    const go = (i) => {
      const os = $$('[role=option]', box)
      if (!os.length) return
      at = (i + os.length) % os.length
      os.forEach((o, j) => o.setAttribute('aria-selected', j === at))
      os[at].scrollIntoView({ block: 'nearest' })
      input.setAttribute('aria-activedescendant', 'o' + at)
    }
    const run = (i) => {
      const f = items[i]
      if (f) (shut(), f())
    }
    input.oninput = fill
    box.onkeydown = (e) => {
      e.stopPropagation()
      if (e.key === 'ArrowDown') (e.preventDefault(), go(at + 1))
      if (e.key === 'ArrowUp') (e.preventDefault(), go(at - 1))
      if (e.key === 'Enter') (e.preventDefault(), run(at))
      if (e.key === 'Escape' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) (e.preventDefault(), shut())
      if (e.key === 'Tab') e.preventDefault()
    }
    box.onpointermove = (e) => {
      const o = e.target.closest('[role=option]')
      if (o && o.getAttribute('aria-selected') !== 'true') go(+o.id.slice(1))
    }
    box.onclick = (e) => {
      const o = e.target.closest('[role=option]')
      if (o) run(+o.id.slice(1))
      else if (e.target === box) shut()
    }
    fill()
    input.focus()
  }
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing(e))) (e.preventDefault(), show())
  })
  return show
}

export const dayName = (at, now) => {
  const d = (x) => Math.floor((x - new Date().getTimezoneOffset() * 60) / 86400)
  const k = d(now) - d(at)
  return k <= 0 ? 'Today' : k === 1 ? 'Yesterday' : new Date(at * 1000).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
}
export const sized = (i, h, cls = '') => img(i, cls).replace('<img', `<img style="aspect-ratio:${i.w}/${i.h};width:min(100%,${Math.round((h * i.w) / i.h)}px)"`)

// A canvas that draws only while it can be seen, at the screen's own sharpness.
export function stage(canvas, draw) {
  const c = canvas.getContext('2d')
  let w = 0, h = 0, on = true, raf = 0, t0 = performance.now()
  const look = () => {
    const s = getComputedStyle(document.documentElement)
    const v = (n) => s.getPropertyValue(n).trim()
    // light-dark() only resolves once it is used as a colour.
    const probe = (n) => { canvas.style.color = `var(${n}, #000)`; return getComputedStyle(canvas).color }
    return { ac: v('--ac-rgb'), fg: v('--fg-rgb'), bg: v('--ink-rgb'), line: theme() === 'light' ? '20,20,24' : v('--fg-rgb'), track: probe('--track') }
  }
  let col = look()
  const paint = (now) => {
    raf = 0
    if (!w) return
    c.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0)
    c.clearRect(0, 0, w, h)
    draw(c, w, h, reduced ? 9999 : now - t0, col)
    if (on && !document.hidden && !reduced) next()
  }
  const next = () => (raf ||= requestAnimationFrame(paint))
  new ResizeObserver(([e]) => {
    w = e.contentRect.width
    h = e.contentRect.height
    canvas.width = w * devicePixelRatio
    canvas.height = h * devicePixelRatio
    next()
  }).observe(canvas)
  new IntersectionObserver(([e]) => ((on = e.isIntersecting), on && next())).observe(canvas)
  document.addEventListener('visibilitychange', next)
  addEventListener('halo-look', () => ((col = look()), next()))
  return next
}
// Round portraits, cut once and reused by the canvases.
const faces = new Map()
export function face(data, pk, ready) {
  if (faces.has(pk)) return faces.get(pk)
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const x = c.getContext('2d')
  x.beginPath()
  x.arc(48, 48, 48, 0, 7)
  x.clip()
  x.fillStyle = `oklch(.4 .07 ${hueOf(pk)})`
  x.fillRect(0, 0, 96, 96)
  x.fillStyle = '#fff'
  x.font = '600 44px Geist, sans-serif'
  x.textAlign = 'center'
  x.textBaseline = 'middle'
  x.fillText([...data.people[pk].name][0].toUpperCase(), 48, 51)
  faces.set(pk, c)
  if (data.people[pk].pic) {
    const i = new Image()
    i.onload = () => {
      const s = Math.max(96 / i.width, 96 / i.height)
      x.drawImage(i, 48 - (i.width * s) / 2, 48 - (i.height * s) / 2, i.width * s, i.height * s)
      ready?.()
    }
    i.src = data.people[pk].pic
  }
  return c
}
