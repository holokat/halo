import { $, $$, el, esc, load, icon, av, acts, act, zap, wire, ago, rich, clip, plain, summary, count, compact, clamp, toast, quoteOnSelect, addReply, newNote, typing, grow, compareStrip, reduced, FILTERS, SORTS, pick, palette, flipTheme, theme, dayName, sized, stage, ME } from './kit.js'
import { makeBoard } from './board.js'
import { paintLogo } from './logos.js'

compareStrip('dial')
const data = await load()
const feed = $('#feed')
const ring = $('#ring')
const talk = $('#talk')
const lines = $('#lines')
const svg = $('#talk svg')
const s = { filter: 'all', sort: 'latest', only: null, board: false }
const ICON = { all: 'home', talk: 'reply', photo: 'photo', quiet: 'quiet', saved: 'save' }
const drafts = {}
const unfolded = new Set()
const opened = new Set() // threads opened inside the note, on screens with no room beside it
let items = []
let active = -1
let lock = null // the note a key, click or the dial asked for; held until the reader scrolls
let drive = null // where the dial is being dragged to
let trail = []
let comp = null // what the dock is writing: { n } for a reply, { fresh: true } for a new note
const name = (pk) => data.people[pk].name
const smooth = reduced ? 'instant' : 'smooth'
const narrow = () => innerWidth <= 1240
const strip = () => $('.strip').offsetHeight
const by = (pk) => (pk === ME ? '<b>You</b>' : `<button data-person="${pk}">${esc(name(pk))}</button>`)
const time = (at) => `<span class="num">${ago(at, data.now)}</span>`

// ------------------------------------------------------------ notes
const scale = (t) => (t.trim().split('\n').length > 4 ? '' : plain(t).length < 64 ? 'big' : plain(t).length < 170 ? 'mid' : '')
const words = (n, fold) => (n.text.trim() ? `<div class="body txt ${scale(n.text)} ${fold ? 'fold' : ''}" data-quote="${n.id}">${rich(n.text)}</div>` : '')
const re = (r, i = 0) => `<div class="re" style="--i:${i}">${av(data, r.pubkey, 36)}<div><div class="nh">${by(r.pubkey)}${time(r.at)}</div>${r.quote ? `<span class="q">${esc(clip(r.quote, 140))}</span>` : ''}<div class="txt">${rich(r.text)}</div></div></div>`
const missing = (n) => (n.replies > n.thread.length ? `<p class="beyond">${n.replies - n.thread.length} more on Nostr that this preview didn’t load</p>` : '')
function row(n) {
  const long = n.text.length > 560 && !unfolded.has(n.id)
  const many = n.imgs.length > 1
  return `<article class="note" data-id="${n.id}" tabindex="-1">
    <header>${av(data, n.pubkey, 38)}<div class="nh">${by(n.pubkey)}${time(n.at)}</div></header>
    ${words(n, long)}${long ? '<button class="more" data-more>Show all</button>' : ''}
    ${n.imgs.length ? `<div class="pics ${many ? 'many' : 'one'}">${n.imgs.map((i) => sized(i, many ? 300 : 620)).join('')}</div>` : ''}
    ${acts(n)}${opened.has(n.id) && narrow() ? `<div class="inl">${n.thread.map(re).join('')}${missing(n) || (n.thread.length ? '' : '<p class="beyond">No replies yet</p>')}</div>` : ''}</article>`
}
const drawBoard = makeBoard(data, $('#board'), { onOpen: (n) => (set({ board: false }), go(items.indexOf(n))) })
function head() {
  if (!s.only) {
    return `<h1>${FILTERS.find((f) => f[0] === s.filter)[1]}</h1>${s.board ? '' : `<div class="group" role="group" aria-label="Order">${SORTS.map(([k, t]) => `<button class="pill sm" data-sort="${k}" aria-pressed="${s.sort === k}">${t}</button>`).join('')}</div>`}`
  }
  const p = data.people[s.only]
  const posts = data.postsOf(s.only)
  const sum = (k) => compact(posts.reduce((a, n) => a + (n[k] || 0), 0))
  const circle = data.circle(s.only)
  return `<div class="who"><button class="pill sm" data-back>${icon('back')}Back</button>${av(data, s.only, 132, { link: false, cls: 'hero' })}<h1>${esc(p.name)}</h1>${p.nip05 ? `<span class="ad">${esc(p.nip05)}</span>` : ''}${p.about ? `<p class="txt">${rich(clip(p.about, 280))}</p>` : ''}
    ${posts.length ? `<div class="nums"><div><b>${posts.length}</b>${posts.length === 1 ? 'note' : 'notes'}</div><div><b>${sum('cheers')}</b>likes</div><div><b>${sum('sats')}</b>sats</div></div>` : ''}
    ${circle.length ? `<div class="facerow" aria-label="People they talk with">${circle.slice(0, 12).map((k) => av(data, k, 44)).join('')}</div>` : ''}</div>`
}
function render({ to = 0, top = true } = {}) {
  items = s.only ? data.postsOf(s.only) : pick(data, s.filter, s.sort)
  document.body.classList.toggle('boarding', s.board)
  $('#head').innerHTML = head()
  $('#board').hidden = !s.board
  let day = ''
  feed.innerHTML = items.map((n) => {
    const d = s.sort === 'latest' || s.only ? dayName(n.at, data.now) : ''
    const h = d && d !== day ? `<h2 class="day">${d}</h2>` : ''
    day = d
    return h + row(n)
  }).join('') || `<p class="empty">${s.filter === 'saved' ? 'Press S on any note to keep it here.' : s.only ? 'No notes of their own here, only replies.' : 'Nothing here right now.'}</p>`
  if (s.board) drawBoard(items)
  active = -1
  drive = null
  lock = to
  $('#faces').innerHTML = items.map((n, i) => `<button data-i="${i}" tabindex="-1" aria-label="${esc(name(n.pubkey))}, ${ago(n.at, data.now)}">${s.only && i ? '<span class="dot"></span>' : ''}${!s.only || !i ? av(data, n.pubkey, 88, { link: false }) : ''}</button>`).join('')
  if (!comp) dock()
  measure()
  if (top) scrollTo({ top: 0, behavior: 'instant' })
  spin = to
  sync()
}
const redraw = (n) => {
  const o = $(`[data-id="${n.id}"]`, feed)
  if (!o) return
  const x = el(row(n))
  x.className = o.className
  x.style.cssText = o.style.cssText
  o.replaceWith(x)
  measure()
}

// ------------------------------------------------------------ which note is lit
let tops = []
let H = 1
const L = () => H * 0.45
function measure() {
  H = innerHeight - strip()
  const base = $('#mid').offsetTop
  tops = $$('.note:not(.draft)', feed).map((o) => [o.offsetTop + base, o.offsetHeight])
}
const limit = () => Math.max(0, document.documentElement.scrollHeight - innerHeight)
const spot = (i) => {
  const [y, h] = tops[i]
  return clamp(y - strip() - Math.max(88, L() - h / 2), 0, limit())
}
// Near the top of the page the line sits higher, so the first notes get their turn too.
const line = () => {
  if (!tops.length) return 0
  const c = tops[0][0] + Math.min(tops[0][1] / 2, 160) - strip()
  return scrollY + strip() + (c < L() ? L() - (L() - c) * clamp(1 - scrollY / 360, 0, 1) : L())
}
function sync() {
  if (!items.length || s.board) { active = -1; return converse() }
  if (drive !== null) return light(clamp(Math.round(drive), 0, items.length - 1))
  if (lock !== null) { aim = lock; return light(lock) }
  const y = line()
  let i = tops.findIndex(([t, h]) => y < t + h + 8)
  if (i < 0) i = tops.length - 1
  const f = clamp((y - tops[i][0]) / tops[i][1], 0, 1) - 0.5
  aim = clamp(i + Math.sign(f) * 0.5 * Math.abs(2 * f) ** 5, 0, items.length - 1)
  light(i)
}
let aim = 0
let spin = 0
let wait
function light(i) {
  wires()
  turn()
  if (i === active) return
  active = i
  $$('.note:not(.draft)', feed).forEach((o, j) => {
    o.classList.toggle('on', j === i)
  })
  $$('#faces button').forEach((b, j) => b.classList.toggle('on', j === i))
  if (comp?.n && comp.n !== items[i] && !drafts[comp.n.id]) shut()
  clearTimeout(wait)
  svg.innerHTML = ''
  wait = setTimeout(converse, reduced ? 0 : 60)
}
function go(i, behavior = smooth) {
  if (i < 0 || !items[i]) return
  lock = i
  drive = null
  scrollTo({ top: spot(i), behavior })
  sync()
}
const free = () => (lock = null)
addEventListener('wheel', free, { passive: true })
addEventListener('touchmove', free, { passive: true })
addEventListener('scroll', sync, { passive: true })
new ResizeObserver(() => { measure(); sync() }).observe(feed)
addEventListener('resize', () => { measure(); if (lock === null) free(); sync() })

// ------------------------------------------------------------ the dial
const GAP = 126
const OVER = 520 // the canvas runs under the notes so nothing is cut at the column edge
$('#ring canvas').style.width = `calc(100% + ${OVER}px)`
let geo = { cx: 0, cy: 0, R: 1, a: 1 }
let last = 0
const turn = stage($('#ring canvas'), (c, cw, h, t, col) => {
  const w = cw - OVER
  const dt = Math.min(60, t - last)
  last = t
  const to = drive ?? aim
  spin = reduced ? to : spin + (to - spin) * (1 - Math.exp(-dt / 95))
  const R = clamp(h * 0.84, 460, 940)
  const px = w - Math.min(92, w * 0.5)
  const cx = px - R, cy = h * 0.45
  const a = 2 * Math.asin(GAP / 2 / R)
  geo = { cx, cy, R, a }
  if (!items.length) return
  // One flat track that the faces ride in.
  const far = Math.asin(Math.min(1, (h * 0.62) / R))
  c.strokeStyle = col.track
  c.lineWidth = 56
  c.beginPath(); c.arc(cx, cy, R, -far, far); c.stroke()
  $$('#faces button').forEach((b, i) => {
    const d = i - spin
    const th = d * a
    if (Math.abs(th) > far + 0.1) return void (b.style.visibility = 'hidden')
    const x = cx + R * Math.cos(th), y = cy + R * Math.sin(th)
    const k = Math.max(0, 1 - Math.abs(d))
    const size = 0.47 + 0.53 * k * k * (3 - 2 * k)
    b.style.cssText = `transform:translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${size.toFixed(3)});opacity:${(0.6 + 0.4 * k).toFixed(2)}`
    // Who comes next, written inside the ring.
    if (w < 330 || k > 0.92) return
    const lx = cx + (R - 46) * Math.cos(th), ly = cy + (R - 46) * Math.sin(th)
    const al = 0.62 * (1 - k) * (lx < 300 ? clamp((ly - 80) / 50, 0, 1) : 1) // clear of the logo
    c.textAlign = 'right'
    c.textBaseline = 'middle'
    c.fillStyle = `rgba(${col.line},${al})`
    c.font = '600 15px Geist, sans-serif'
    const n = items[i]
    c.fillText(s.only ? ago(n.at, data.now) : clip(name(n.pubkey), 22), lx, s.only ? ly : ly - 9)
    c.fillStyle = `rgba(${col.line},${al * 0.62})`
    c.font = '400 14px Geist, sans-serif'
    if (!s.only) c.fillText(ago(n.at, data.now), lx, ly + 10)
  })
})
let grab = null
let dragged = false
ring.addEventListener('pointerdown', (e) => { if (!e.button && items.length) ((dragged = false), (grab = { y: e.clientY, p: spin, id: e.pointerId })) })
addEventListener('pointermove', (e) => {
  if (!grab) return
  const dy = e.clientY - grab.y
  if (!dragged && Math.abs(dy) < 5) return
  if (!dragged) ring.setPointerCapture(grab.id)
  dragged = true
  lock = null
  drive = clamp(grab.p - dy / GAP, 0, items.length - 1)
  const i = Math.floor(drive)
  const j = Math.min(i + 1, items.length - 1)
  scrollTo({ top: spot(i) + (spot(j) - spot(i)) * (drive - i), behavior: 'instant' })
  sync()
})
const drop = () => {
  if (grab && dragged && drive !== null) go(Math.round(drive))
  grab = null
}
addEventListener('pointerup', drop)
addEventListener('pointercancel', drop)

// ------------------------------------------------------------ the conversation beside it
function converse() {
  const n = items[active]
  if (!n || narrow()) return void ((lines.innerHTML = ''), (svg.innerHTML = ''))
  const who = n.pubkey === ME ? 'your note' : clip(name(n.pubkey), 24)
  const more = n.thread.length || n.pubkey === ME ? [] : data.postsOf(n.pubkey).filter((x) => x !== n && plain(x.text)).slice(0, 3)
  lines.innerHTML = `<div><h2 style="--i:0">${n.replies ? count(n.replies, 'reply', 'replies') : 'No replies yet'}</h2>
    ${n.thread.map((r, i) => re(r, i + 1)).join('')}${missing(n)}
    <button class="txtbtn" data-reply style="--i:${n.thread.length + 1}"><b>${n.replies ? 'Join in' : `Be the first to answer ${esc(who)}`}</b></button>
    ${more.length && !s.only ? `<h2 style="--i:3;margin-top:22px">More from ${esc(who)}</h2>${more.map((x, i) => `<button class="li" style="--i:${i + 4}" data-go="${x.id}"><b>${esc(summary(x, 90))}</b>${ago(x.at, data.now)}</button>`).join('')}` : ''}</div>`
  lines.scrollTop = 0
  live()
  wires(true)
}
// The lit note reaches out to everyone who answered it.
const PAD = 120
const list = () => $$('.re', lines)
function wires(fresh) {
  const rs = list()
  const card = $('.note.on:not(.draft)', feed)
  if (!rs.length || !card || narrow()) return void (svg.innerHTML && (svg.innerHTML = ''))
  if (fresh || $$('path', svg).length !== rs.length + 1) svg.innerHTML = `<path class="from" pathLength="1" style="--i:0"/>${rs.map((_, i) => `<path pathLength="1" style="--i:${i + 1}"/>`).join('')}`
  const box = talk.getBoundingClientRect()
  const c = card.getBoundingClientRect()
  let y0 = clamp(L(), Math.min(c.top - box.top + 44, c.bottom - box.top - 44), c.bottom - box.top - 44)
  const fx = PAD + rs[0].offsetLeft - 5
  const tx = fx - 26
  const k = 13
  const ps = $$('path', svg)
  const at = rs.map((r, i) => ({ p: ps[i + 1], y: r.offsetTop - lines.scrollTop + 18 }))
  // Level with a face already? Then run straight into it.
  y0 = at.find((o) => Math.abs(o.y - y0) < k + 3)?.y ?? y0
  ps[0].setAttribute('d', `M${PAD},${y0}H${tx}`)
  const run = (side, dir) => {
    let from = y0
    side.forEach(({ p, y }) => {
      if (y === y0) return p.setAttribute('d', `M${tx},${y}H${fx}`)
      p.setAttribute('d', `M${tx},${from}V${y - dir * k}Q${tx},${y} ${tx + k},${y}H${fx}`)
      from = y - dir * k
    })
  }
  run(at.filter((o) => o.y >= y0), 1)
  run(at.filter((o) => o.y < y0).reverse(), -1)
}
lines.addEventListener('scroll', () => wires(), { passive: true })
lines.addEventListener('pointerover', (e) => {
  const i = list().indexOf(e.target.closest('.re'))
  $$('path', svg).forEach((p, j) => p.classList.toggle('now', i >= 0 && j === i + 1))
})
lines.addEventListener('pointerleave', () => $$('path.now', svg).forEach((p) => p.classList.remove('now')))

// ------------------------------------------------------------ the dock
const box = $('#dock')
function morph(html, cls) {
  const a = box.getBoundingClientRect()
  $('#in').innerHTML = html
  $('#in').className = cls
  const b = $('#in').getBoundingClientRect()
  if (a.width && !reduced && Math.abs(a.width - b.width) + Math.abs(a.height - b.height) > 2) box.animate([{ width: a.width + 'px', height: a.height + 'px' }, { width: b.width + 'px', height: b.height + 'px' }], { duration: 620, easing: getComputedStyle(document.documentElement).getPropertyValue('--spring') })
}
function dock() {
  morph(`${FILTERS.map(([k, t]) => `<button data-filter="${k}" ${!s.only && s.filter === k ? 'aria-current="true"' : ''} aria-label="${t}" title="${t}">${icon(ICON[k])}<span>${t}</span></button>`).join('')}<i></i><button data-find aria-label="Search" title="Search">${icon('search')}</button><button data-board aria-label="${s.board ? 'Back to the feed' : 'Board view'}" title="${s.board ? 'Back to the feed' : 'Board view'}">${icon(s.board ? 'feed' : 'board')}</button><button class="write" data-write aria-label="Write a note" title="Write a note">${icon('pen')}</button>`, 'bar')
}
const key = () => (comp?.n ? comp.n.id : 'new')
function compose(c) {
  comp = c
  const n = c.n
  if (c.fresh) {
    if (s.only || s.board || s.filter !== 'all' || s.sort !== 'latest') set({ only: null, board: false, filter: 'all', sort: 'latest' })
    scrollTo({ top: 0, behavior: smooth })
  }
  document.body.classList.toggle('writing', !!c.fresh)
  morph(`<form><div class="hd">${n ? av(data, n.pubkey, 28, { link: false }) : ''}<span>${n ? `Reply to ${esc(name(n.pubkey))}` : 'New note'}</span><button type="button" class="ib" data-shut aria-label="Close">${icon('close')}</button></div>${c.quote ? `<span class="q">${esc(clip(c.quote, 140))}</span>` : ''}<textarea id="say" rows="1" aria-label="${n ? `Reply to ${esc(name(n.pubkey))}` : 'Write a note'}" placeholder="${n ? 'Say it' : 'What’s on your mind?'}">${esc(drafts[key()] || '')}</textarea><div class="ft"><button class="pill pri" ${drafts[key()] ? '' : 'disabled'}>${n ? 'Reply' : 'Post'}</button></div></form>`, 'comp')
  const t = $('#say')
  grow(t)
  t.focus({ preventScroll: true })
  t.setSelectionRange(t.value.length, t.value.length)
  live()
}
// What you type appears where it will land, as you type it.
function live() {
  $$('.draft').forEach((o) => o.remove())
  const v = comp && drafts[key()]
  if (!v?.trim()) return comp?.n && wires()
  const mine = { pubkey: ME, at: data.now, text: v, quote: comp.quote }
  if (comp.fresh) {
    feed.prepend(el(`<article class="note on draft"><header>${av(data, ME, 38)}<div class="nh"><b>You</b>${time(data.now)}</div></header><div class="body txt ${scale(v)}">${rich(v)}</div></article>`))
  } else if (items[active] === comp.n && !narrow()) {
    const r = el(re(mine))
    r.classList.add('draft')
    $('[data-reply]', lines).before(r)
    lines.scrollTop = Math.max(0, r.offsetTop + r.offsetHeight - lines.clientHeight + 170)
    wires()
  }
}
function shut() {
  if (!comp) return
  comp = null
  document.body.classList.remove('writing')
  live()
  dock()
  wires()
}
function send() {
  const v = $('#say').value.trim()
  if (!v) return
  const { n, quote } = comp
  delete drafts[key()]
  if (n) {
    addReply(data, n, v, quote)
    n.thread.at(-1).fresh = false
    if (narrow()) opened.add(n.id)
    shut()
    redraw(n)
    if (items[active] === n) {
      converse()
      list().forEach((r) => (r.style.animation = 'none'))
      lines.scrollTop = 1e6
    }
  } else {
    newNote(data, v)
    shut()
    render()
    toast('Posted in this preview only')
  }
}
const reply = (n, quote = '') => {
  if (s.board) set({ board: false })
  const i = items.indexOf(n)
  if (i >= 0 && i !== active) go(i)
  if (narrow() && !opened.has(n.id)) (opened.add(n.id), redraw(n))
  compose({ n, quote })
}

// ------------------------------------------------------------ moving around
const swap = (fn) => (document.startViewTransition && !reduced && !document.hidden ? document.startViewTransition(fn) : fn())
function set(o) {
  Object.assign(s, o)
  if (comp && !comp.fresh) shut()
  render()
}
function person(pk, from) {
  if (pk === ME || (s.only === pk && !s.board)) return
  trail.push({ ...s, y: scrollY, at: active })
  if (comp) shut()
  const face = from?.classList.contains('av') ? from : null
  if (face) face.style.viewTransitionName = 'face'
  swap(() => {
    if (face) face.style.viewTransitionName = ''
    Object.assign(s, { only: pk, board: false })
    render()
    $('.hero').style.viewTransitionName = 'face'
  })
}
function back() {
  const { y, at, ...was } = trail.pop() || { only: null, y: 0, at: 0 }
  swap(() => {
    Object.assign(s, was)
    render({ to: Math.max(0, at), top: false })
    scrollTo({ top: y, behavior: 'instant' })
  })
}
function open(id) {
  const n = data.byId.get(id)
  if (!items.includes(n)) {
    if (data.notes.includes(n)) set({ filter: 'all', only: null, board: false })
    else person(n.pubkey)
  } else if (s.board) set({ board: false })
  requestAnimationFrame(() => go(items.indexOf(n)))
}
const board = () => set({ board: !s.board, only: null })
const list0 = (k) => { trail = []; set({ filter: k, only: null, board: s.board && !s.only }) }
let clicked
document.addEventListener('click', (e) => (clicked = e.target.closest('[data-person]')), true)
document.addEventListener('pointerdown', (e) => (clicked = e.target.closest('[data-person]')), true)
wire(data, { onPerson: (pk) => person(pk, clicked), onReply: (n) => reply(n), onSave: () => s.filter === 'saved' && render() })
quoteOnSelect((id, text) => reply(data.byId.get(id), text))
const find = palette(data, {
  onPerson: (pk) => person(pk),
  onNote: (n) => open(n.id),
  commands: () => [
    { label: 'Write a note', key: 'N', icon: 'pen', run: () => compose({ fresh: true }) },
    { label: s.board ? 'Switch to the feed' : 'Switch to the board', key: 'B', icon: s.board ? 'feed' : 'board', run: board },
    ...FILTERS.map(([k, t]) => ({ label: `Go to ${t}`, icon: ICON[k], run: () => list0(k) })),
    { label: theme() === 'dark' ? 'Use light mode' : 'Use dark mode', icon: 'sun', run: flipTheme }
  ]
})
document.addEventListener('click', (e) => {
  const on = (q) => e.target.closest(q)
  let b
  if ((b = on('#faces [data-i]'))) return dragged ? (dragged = false) : go(+b.dataset.i)
  if (on('#logo')) { if (s.only || s.board || s.filter !== 'all') return list0('all'); lock = 0; scrollTo({ top: 0, behavior: smooth }); return sync() }
  if ((b = on('[data-filter]'))) return list0(b.dataset.filter)
  if ((b = on('[data-sort]'))) return set({ sort: b.dataset.sort })
  if (on('[data-find]')) return find()
  if (on('[data-board]')) return board()
  if (on('[data-write]')) return compose({ fresh: true })
  if (on('[data-shut]')) return shut()
  if (on('[data-back]')) return back()
  if (on('[data-reply]')) return reply(items[active])
  if ((b = on('[data-go]'))) return open(b.dataset.go)
  const o = on('#feed .note:not(.draft)')
  if (!o || on('a') || !getSelection().isCollapsed) return
  const n = data.byId.get(o.dataset.id)
  if (on('[data-more]')) { unfolded.add(n.id); redraw(n); return sync() }
  if (narrow() && !on('.inl')) { opened.has(n.id) ? opened.delete(n.id) : opened.add(n.id); redraw(n) }
  const i = items.indexOf(n)
  if (i !== active) go(i)
})
document.addEventListener('submit', (e) => (e.preventDefault(), send()))
document.addEventListener('input', (e) => {
  if (e.target.id !== 'say') return
  drafts[key()] = e.target.value
  grow(e.target)
  $('#dock .pri').disabled = !e.target.value.trim()
  live()
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (comp) return shut()
    if (s.only) return back()
    if (s.board) return board()
  }
  if (e.target.id === 'say' && e.key === 'Enter' && !e.isComposing && (comp.n ? !e.shiftKey : e.metaKey || e.ctrlKey)) return (e.preventDefault(), send())
  if (typing(e)) return
  const step = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 }[e.key]
  if (step && !s.board && items.length) {
    if (e.target.closest?.('#lines') && e.key.startsWith('Arrow')) return
    e.preventDefault()
    return go(clamp(active + step, 0, items.length - 1))
  }
  if ([' ', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) return free()
  if (e.key === 'n') return (e.preventDefault(), compose({ fresh: true }))
  if (e.key === 'b') return board()
  const n = !s.board && items[active]
  if (!n) return
  if (e.key === 'r') (e.preventDefault(), reply(n))
  if (e.key === 'l') act(data, n, 'like')
  if (e.key === 's') (act(data, n, 'save'), s.filter === 'saved' && render())
  if (e.key === 'z') zap(n, 21)
})
history.scrollRestoration = 'manual'
paintLogo()
render()
document.fonts.ready.then(() => (measure(), sync(), turn()))
