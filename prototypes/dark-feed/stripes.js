import { $, $$, el, esc, load, icon, av, acts, act, zap, wire, ago, rich, plain, count, clamp, toast, quoteOnSelect, addReply, newNote, typing, grow, compareStrip, reduced, FILTERS, SORTS, pick, palette, flipTheme, theme, ME } from './kit.js'
import { ICON, toneOf, by, time, nav, thread, say, facts, faces, about, lead } from './bits.js'
import { paintLogo } from './logos.js'

compareStrip('stripes')
const data = await load()
const stack = $('#stack')
const s = { filter: 'all', sort: 'latest', only: null }
const drafts = {}
const quotes = {}
let items = [] // { n } a note, { pk } a person, { write: true } a blank band
let rows = []
let p = 0 // where the opening is, in rows; fractions sit between two bands
let to = 0
let open = -1
let raf = 0
let last = 0
let trail = []
const name = (pk) => data.people[pk].name
const narrow = () => innerWidth <= 980

// ------------------------------------------------------------ bands
const tone = (it) => toneOf(it.write ? ME : it.pk || it.n.pubkey)
function bar(it) {
  if (it.write) return '<b style="grid-column:1/-1">New note</b>'
  if (it.pk) return `${av(data, it.pk, 30, { link: false })}<b>${esc(name(it.pk))}</b><span>Profile</span>`
  const { n } = it
  return `${av(data, n.pubkey, 30, { link: false })}<b>${esc(name(n.pubkey))}</b><span>${esc(lead(n))}</span><span class="rc">${n.replies ? count(n.replies, 'reply', 'replies') : ''}</span><span class="num">${ago(n.at, data.now)}</span>`
}
const shots = (n, cls) => (n.imgs.length ? `<div class="shot ${cls} ${n.imgs.length > 1 ? 'many' : 'one'}">${n.imgs.map((i) => `<img src="${i.src}" width="${i.w}" height="${i.h}" style="aspect-ratio:${i.w}/${i.h}" alt="Photo attached to this note">`).join('')}</div>` : '')
function full(it) {
  if (it.write) return `<form class="main" data-new style="grid-column:1/-1"><div class="hd">${av(data, ME, 48)}<div class="nh"><b>You</b></div></div><textarea id="new" aria-label="Write a note" placeholder="What’s on your mind?">${esc(drafts.new || '')}</textarea><div style="display:flex;justify-content:flex-end"><button class="pill" ${drafts.new?.trim() ? '' : 'disabled'}>Post</button></div></form>`
  if (it.pk) {
    const pk = it.pk
    const c = data.circle(pk)
    return `<div class="main"><div class="hd"><button class="pill sm" data-back>${icon('back')}Back</button></div><div class="fit"><div style="display:flex;align-items:center;gap:.16em">${av(data, pk, 132, { link: false })}<span class="fitme">${esc(name(pk))}</span></div></div>${facts(data, pk)}</div><div class="side"><div class="res">${about(data, pk) ? `<div class="bio txt">${about(data, pk)}</div>` : ''}${c.length ? `<div class="nh"><b>Talks with</b></div><div class="facerow">${faces(data, pk)}</div>` : ''}</div></div>`
  }
  const { n } = it
  return `<div class="main"><div class="hd">${av(data, n.pubkey, 48)}<div class="nh">${by(data, n.pubkey)}${time(data, n.at)}</div></div><div class="fit" tabindex="-1"><div><div class="txt" data-quote="${n.id}">${rich(n.text)}</div>${shots(n, 'in')}</div></div>${acts(n)}</div>${shots(n, '')}<div class="side"><div class="res">${thread(data, n)}</div>${say(data, n, drafts[n.id], quotes[n.id])}</div>`
}
// Set the words as large as the open band allows.
function fit(row) {
  const f = $('.fit', row)
  if (!f) return
  const me = $('.fitme', f)
  let a = 17, b = me ? 190 : 124
  const ok = (z) => {
    f.style.fontSize = z + 'px'
    f.classList.toggle('small', z < 30)
    return f.scrollHeight <= f.clientHeight + 1 && f.scrollWidth <= f.clientWidth + 1
  }
  for (let i = 0; i < 8; i++) { const m = (a + b) / 2; ok(m) ? (a = m) : (b = m) }
  ok(Math.floor(a))
}
function fill(i) {
  const row = rows[i]
  if (!row || row.done) return
  row.done = true
  $('.full', row).innerHTML = full(items[i])
  $('.full', row).style.height = size(i) + 'px'
  fit(row)
}
const refill = (n) => {
  const i = items.findIndex((x) => x.n === n)
  if (i < 0) return
  rows[i].done = false
  $('.bar', rows[i]).innerHTML = bar(items[i])
  fill(i)
}

// ------------------------------------------------------------ the squeeze
const GAP = 2
const B = () => (narrow() ? 40 : 44)
const near = (H) => clamp(Math.floor((H * (narrow() ? 0.3 : 0.36)) / 2 / B()), 1, 8)
const smooth = (x) => x * x * (3 - 2 * x)
function heights(at) {
  const H = stack.clientHeight
  const n = items.length
  const K = near(H)
  const S = clamp((H * 0.17) / Math.max(1, n - 2 * K), 4, 12)
  let rest = 0
  const w = []
  const h = items.map((_, i) => {
    const d = Math.abs(i - at)
    w[i] = d < 1 ? 1 - smooth(d) : 0
    const c = d <= K ? B() : d < K + 1 ? B() + (S - B()) * smooth(d - K) : S
    rest += c * (1 - w[i]) + (c < 24 && !w[i] ? 0 : GAP)
    return c
  })
  const O = H - rest + GAP
  return [h.map((c, i) => c * (1 - w[i]) + O * w[i]), w, O]
}
const size = (i) => Math.max(200, heights(i)[2])
function draw() {
  const [h, w] = heights(p)
  let y = 0
  rows.forEach((r, i) => {
    const thin = w[i] === 0 && h[i] < 24
    const px = Math.round(y)
    r.style.transform = `translateY(${px}px)`
    r.style.height = Math.max(1, Math.round(y + h[i]) - px) + 'px'
    r.classList.toggle('thin', thin)
    r.classList.toggle('lit', w[i] > 0)
    $('.ink', r).style.transform = `scaleY(${w[i].toFixed(3)})`
    $('.bar', r).style.opacity = thin ? 0 : clamp(1 - w[i] * 3, 0, 1)
    const f = $('.full', r)
    f.style.opacity = clamp((w[i] - 0.55) / 0.4, 0, 1)
    r.classList.toggle('on', w[i] > 0.5)
    if (w[i] > 0) fill(i)
    y += h[i] + (thin ? 0 : GAP)
  })
  const now = Math.round(p)
  if (now !== open) {
    open = now
    rows.forEach((r, i) => $('.bar', r).setAttribute('aria-expanded', i === now))
  }
}
function tick(t) {
  raf = 0
  const dt = Math.min(50, t - last || 16)
  last = t
  p = reduced || Math.abs(to - p) < 0.002 ? to : p + (to - p) * (1 - Math.exp(-dt / 85))
  draw()
  if (p !== to) raf = requestAnimationFrame(tick)
}
const run = () => (raf ||= requestAnimationFrame((t) => ((last = t - 16), tick(t))))
let snap
function go(x, settle = true) {
  to = clamp(x, 0, Math.max(0, items.length - 1))
  clearTimeout(snap)
  if (settle) to = Math.round(to)
  run()
}
let rest = 0
stack.addEventListener('wheel', (e) => {
  const box = e.target.closest('.res,.fit')
  if (box && box.scrollHeight > box.clientHeight + 2 && !(e.deltaY < 0 ? box.scrollTop <= 0 : box.scrollTop + box.clientHeight >= box.scrollHeight - 1)) return void (rest = e.timeStamp)
  e.preventDefault()
  if (e.timeStamp - rest < 260) return void (rest = e.timeStamp) // the end of a scroll inside a band should not fling the stack
  const from = to
  go(to + clamp(e.deltaY, -160, 160) / 150, false)
  snap = setTimeout(() => go(e.deltaY > 0 ? Math.ceil(to - 0.12) : Math.floor(to + 0.12)), 110)
}, { passive: false })
let touch = null
stack.addEventListener('touchstart', (e) => (touch = { y: e.touches[0].clientY, at: to, box: e.target.closest('.res,.fit') }), { passive: true })
stack.addEventListener('touchmove', (e) => {
  const dy = e.touches[0].clientY - touch.y
  const b = touch.box
  if (b && b.scrollHeight > b.clientHeight + 2 && !touch.on && !(dy > 0 ? b.scrollTop <= 0 : b.scrollTop + b.clientHeight >= b.scrollHeight - 1)) { b.scrollTop -= dy; touch.y = e.touches[0].clientY; return }
  if (Math.abs(dy) > 8) (touch.on = true, go(touch.at - dy / 130, false))
}, { passive: true })
stack.addEventListener('touchend', () => { if (touch?.on) go(to); touch = null })
new ResizeObserver(() => { rows.forEach((r) => (r.done = false)); $$('.full', stack).forEach((f) => (f.innerHTML = '')); draw() }).observe(stack)

// ------------------------------------------------------------ lists
function render(at = 0) {
  const ns = s.only ? data.postsOf(s.only) : pick(data, s.filter, s.sort)
  items = [...(s.write ? [{ write: true }] : []), ...(s.only ? [{ pk: s.only }] : []), ...ns.map((n) => ({ n }))]
  $('#nav').innerHTML = nav(s.only ? '' : s.filter)
  stack.innerHTML = items.length ? '' : `<p class="empty">${s.filter === 'saved' ? 'Press S on any note to keep it here.' : 'Nothing here right now.'}</p>`
  rows = items.map((it, i) => el(`<article class="row" data-i="${i}" style="--c:${tone(it)}"><div class="ink"></div><button class="bar" tabindex="-1">${bar(it)}</button><div class="full"></div></article>`))
  stack.append(...rows)
  open = -1
  p = to = clamp(at, 0, Math.max(0, items.length - 1))
  if (!reduced && items.length > 1) p = to + 0.9 > items.length - 1 ? to - 0.9 : to + 0.9
  draw()
  run()
}
const set = (o, at) => { Object.assign(s, { write: false }, o); render(at) }
const person = (pk) => { if (pk === ME || s.only === pk) return; trail.push({ ...s, at: open }); set({ only: pk }) }
const back = () => { const { at, ...was } = trail.pop() || { only: null, at: 0 }; set(was, at) }
const write = () => { if (s.write) return $('#new')?.focus(); set({ write: true, only: null, filter: 'all', sort: 'latest' }); p = to; draw(); $('#new').focus() }
const stop = () => set({ write: false })
const list = (k) => { trail = []; set({ filter: k, only: null }) }
const see = (n) => { let i = items.findIndex((x) => x.n === n); if (i < 0) (set({ filter: 'all', only: data.notes.includes(n) ? null : n.pubkey }), (i = items.findIndex((x) => x.n === n))); go(i) }
const reply = (n, quote) => {
  if (quote) quotes[n.id] = quote
  const i = items.findIndex((x) => x.n === n)
  go(i)
  if (quote) refill(n)
  fill(i)
  rows[i].classList.add('on')
  setTimeout(() => $('textarea', rows[i])?.focus({ preventScroll: true }), reduced ? 0 : 60)
}
wire(data, { onPerson: person, onReply: reply, onSave: () => s.filter === 'saved' && render(open) })
quoteOnSelect((id, t) => reply(data.byId.get(id), t))
const find = palette(data, {
  onPerson: person,
  onNote: see,
  commands: () => [
    { label: 'Write a note', key: 'N', icon: 'pen', run: write },
    ...FILTERS.map(([k, t]) => ({ label: `Go to ${t}`, icon: ICON[k], run: () => list(k) })),
    ...SORTS.map(([k, t]) => ({ label: `Order by ${t.toLowerCase()}`, icon: 'feed', run: () => set({ sort: k, only: null }) })),
    { label: theme() === 'dark' ? 'Use light mode' : 'Use dark mode', icon: 'sun', run: flipTheme }
  ]
})
function send(form) {
  const t = $('textarea', form)
  const v = t.value.trim()
  if (!v) return
  if (form.dataset.new !== undefined) {
    delete drafts.new
    newNote(data, v)
    set({})
    return toast('Posted in this preview only')
  }
  const n = data.byId.get(form.dataset.say)
  addReply(data, n, v, quotes[n.id])
  delete drafts[n.id]
  delete quotes[n.id]
  refill(n)
  n.thread.at(-1).fresh = false
  const r = rows[open]
  $('.res', r).scrollTop = 1e6
  $('textarea', r).focus({ preventScroll: true })
}
document.addEventListener('submit', (e) => (e.preventDefault(), send(e.target)))
document.addEventListener('input', (e) => {
  const f = e.target.form
  if (!f) return
  const on = !!e.target.value.trim()
  if (f.dataset.say) (drafts[f.dataset.say] = e.target.value, grow(e.target), ($('.go', f).disabled = !on))
  else (drafts.new = e.target.value, ($('.pill', f).disabled = !on))
})
document.addEventListener('click', (e) => {
  const on = (q) => e.target.closest(q)
  let b
  if (on('#logo')) return s.only || s.write || s.filter !== 'all' ? list('all') : go(0)
  if ((b = on('[data-filter]'))) return list(b.dataset.filter)
  if (on('[data-find]')) return find()
  if (on('[data-write]')) return write()
  if (on('[data-back]')) return back()
  if ((b = on('.row')) && !b.classList.contains('on')) go(+b.dataset.i)
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (s.write) return stop()
    if (e.target.matches('textarea')) return e.target.blur()
    if (s.only) return back()
  }
  if (e.key === 'Enter' && e.target.matches('textarea') && !e.isComposing && (e.target.id === 'new' ? e.metaKey || e.ctrlKey : !e.shiftKey)) return (e.preventDefault(), send(e.target.form))
  if (typing(e)) return
  const step = { j: 1, ArrowDown: 1, ' ': 1, k: -1, ArrowUp: -1 }[e.key]
  if (step && !(e.key === ' ' && e.target.matches('button'))) return (e.preventDefault(), document.activeElement.blur(), go(Math.round(to) + step))
  if (e.key === 'n') return (e.preventDefault(), write())
  const n = items[open]?.n
  if (!n) return
  if (e.key === 'r') (e.preventDefault(), reply(n))
  if (e.key === 'l') act(data, n, 'like')
  if (e.key === 's') (act(data, n, 'save'), s.filter === 'saved' && render(open))
  if (e.key === 'z') zap(n, 21)
})
$('[data-find]').innerHTML = icon('search')
$('[data-write]').innerHTML = icon('pen')
paintLogo()
render()
document.fonts.ready.then(() => rows.forEach((r) => r.done && fit(r)))
