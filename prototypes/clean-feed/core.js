// Shared by the three clean directions. Nothing here talks to Nostr.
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
  quote: '<path d="M5 17V11.500C5 8.500 6.500 7 9 6.500M14 17v-5.500c0-3 1.500-4.500 4-5M5 12h4.500v5H5M14 12h4.500v5H14"/>'
}
export const icon = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`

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

// Each public key draws its own ring. A copied name or photo can't copy the ring.
export const hueOf = (pk) => Math.round((parseInt(pk.slice(8, 12), 16) / 65535) * 360)
export function ring(pk) {
  const b = pk.match(/../g).map((x) => parseInt(x, 16))
  const total = b.slice(1, 9).reduce((s, x) => s + x + 60, 0)
  let at = 0
  const L = 2 * Math.PI * 45
  const arcs = b.slice(1, 9).map((x, i) => {
    const len = ((x + 60) / total) * L
    const c = `oklch(${i % 2 ? 0.62 : 0.74} .17 ${(hueOf(pk) + (b[i + 10] % 3) * 45) % 360})`
    const s = `<circle r="45" stroke="${c}" stroke-width="${3 + (b[i + 18] % 3) * 1.6}" stroke-dasharray="${Math.max(1, len - 5)} ${L}" stroke-dashoffset="${-at}"/>`
    at += len
    return s
  })
  return `<svg viewBox="-50 -50 100 100" fill="none" aria-hidden="true">${arcs.join('')}</svg>`
}
export function av(data, pk, size = 40, { link = true, cls = '' } = {}) {
  const p = data.people[pk] || { name: '?' }
  const h = hueOf(pk)
  const pic = p.pic ? `<img src="${p.pic}" alt="" loading="lazy" draggable="false">` : `<span style="background:oklch(.86 .07 ${h});color:oklch(.33 .09 ${h})">${esc([...p.name][0].toUpperCase())}</span>`
  return link && pk !== ME
    ? `<button class="av ${cls}" style="--s:${size}px" data-person="${pk}" aria-label="Open ${esc(p.name)}’s profile">${pic}${ring(pk)}</button>`
    : `<span class="av ${cls}" style="--s:${size}px">${pic}${ring(pk)}</span>`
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
      if (t.length < 3 || !host || !host.contains(s.focusNode)) return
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

export function compareStrip(current) {
  const saved = localStorage.getItem('halo-theme')
  const dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  const set = (d) => {
    document.documentElement.dataset.theme = d ? 'dark' : 'light'
    if (b) b.textContent = d ? 'Light mode' : 'Dark mode'
  }
  const s = el(`<nav class="strip" aria-label="Compare directions">${['clear', 'people', 'range'].map((x) => `<a href="${x}.html" ${x === current ? 'aria-current="page"' : ''}>${x[0].toUpperCase() + x.slice(1)}</a>`).join('')}<button type="button"></button></nav>`)
  const b = $('button', s)
  set(dark)
  b.onclick = () => {
    const d = document.documentElement.dataset.theme !== 'dark'
    localStorage.setItem('halo-theme', d ? 'dark' : 'light')
    set(d)
  }
  document.body.prepend(s)
}
