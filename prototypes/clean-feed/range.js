import { $, $$, el, esc, load, icon, av, acts, act, wire, ago, headline, summary, rich, clip, plain, img, matches, count, toast, quoteOnSelect, addReply, newNote, typing, grow, compareStrip, reduced, clamp, ME, zap } from './core.js'

compareStrip('range')
const data = await load()
const feed = $('#feed')
const head = $('#head')
const HOUR = 3600
let zoom = 1
let person = null
let query = ''
let order = 'busy'
let from, to, lo, hi, bins
let quote = {}
const drafts = {}
const pool = () => (person ? data.postsOf(person) : data.notes)

// ------------------------------------------------------------ time scale
const N = () => (innerWidth < 700 ? 24 : 48)
function setDomain() {
  const t = pool().map((n) => n.at)
  hi = person ? Math.max(...t) + HOUR : data.now
  lo = Math.min(...t, hi - 6 * HOUR)
  from = lo
  to = hi
}
function drawScale() {
  const n = N()
  bins = Array(n).fill(0)
  const put = (at) => {
    if (at >= lo && at <= hi) bins[clamp(Math.floor(((at - lo) / (hi - lo)) * n), 0, n - 1)]++
  }
  pool().forEach((x) => (put(x.at), x.thread.forEach((r) => put(r.at))))
  const max = Math.max(...bins)
  $('#bars').innerHTML = bins.map((b) => `<i style="height:${(b / max) * 100}%"></i>`).join('')
  // Labels on real clock hours; whole days when the span is long.
  const span = (hi - lo) / HOUR
  const w = $('#scale').clientWidth
  const every = [3, 6, 12, 24, 48, 96, 168, 336, 720, 1440, 4320].find((s) => (s / span) * w > 74) || 8760
  const d = new Date(lo * 1000)
  d.setHours(0, 0, 0, 0)
  let html = ''
  for (; d.getTime() / 1000 < hi; d.setHours(d.getHours() + every)) {
    const x = (d.getTime() / 1000 - lo) / (hi - lo)
    if (x < 0 || x * w > w - 44) continue
    const day = d.getHours() === 0
    html += `<span style="left:${x * 100}%">${day ? d.toLocaleDateString('en-GB', every > 48 ? { day: 'numeric', month: 'short' } : { weekday: 'long' }) : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>`
  }
  $('#ticks').innerHTML = html
  drawWin()
}
function drawWin() {
  const a = (from - lo) / (hi - lo)
  const b = (to - lo) / (hi - lo)
  const w = $('#win')
  w.style.left = a * 100 + '%'
  w.style.width = (b - a) * 100 + '%'
  w.classList.toggle('full', a < 0.001 && b > 0.999)
  $$('#bars i').forEach((x, i) => x.classList.toggle('in', (i + 0.5) / bins.length > a && (i + 0.5) / bins.length < b))
  const say = (t) => new Date(t * 1000).toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' })
  $$('.grip').forEach((g, i) => {
    g.setAttribute('aria-valuemin', 0)
    g.setAttribute('aria-valuemax', 100)
    g.setAttribute('aria-valuenow', Math.round((i ? b : a) * 100))
    g.setAttribute('aria-valuetext', say(i ? to : from))
  })
}
const whole = () => from <= lo + 1 && to >= hi - 1

// ------------------------------------------------------------ content
function notes() {
  const v = pool().filter((n) => n.at >= from && n.at <= to && matches(n, query))
  return v.sort(order === 'busy' ? (a, b) => (b.pubkey === ME) - (a.pubkey === ME) || b.heat - a.heat : (a, b) => b.at - a.at)
}
const hi_ = (html) => (query ? html.replace(new RegExp(`(${esc(query).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![^<]*>)`, 'gi'), '<mark>$1</mark>') : html)
const vt = (n) => `data-note="${n.id}"`
const views = [
  (n, max) => `<button class="n0" ${vt(n)} style="--w:${Math.sqrt(n.heat / max).toFixed(2)}"><span class="top"><span class="sum">${hi_(esc(headline(n, 80)))}</span>${n.imgs[0] ? `<img src="${n.imgs[0].src}" alt="" loading="lazy">` : ''}</span><span class="by">${av(data, n.pubkey, 22, { link: false })}<b>${esc(n.person.name)}</b><span>${ago(n.at, data.now)}</span>${n.replies ? `<span class="num">${icon('reply')}${n.replies}</span>` : ''}</span></button>`,
  (n) => {
    const t = plain(n.text)
    return `<article class="n1" ${vt(n)}><div class="hd">${av(data, n.pubkey, 34)}<button data-person="${n.pubkey}"><b>${esc(n.person.name)}</b></button><span class="t">${ago(n.at, data.now)}</span></div>${t ? `<div class="txt ${t.length < 90 ? 'big' : ''}">${hi_(t.length > 300 ? esc(clip(t, 280)) : rich(n.text))}</div>` : ''}${n.imgs[0] ? img(n.imgs[0]) : ''}${acts(n)}</article>`
  },
  (n) => {
    const t = plain(n.text)
    return `<article class="n2" ${vt(n)}><div class="l"><div class="hd">${av(data, n.pubkey, 44)}<button data-person="${n.pubkey}"><b>${esc(n.person.name)}</b></button><span class="t">${ago(n.at, data.now)}</span></div>${t ? `<div class="txt ${t.length < 130 ? 'big' : ''}" data-quote="${n.id}">${hi_(rich(n.text))}</div>` : ''}${n.imgs.length ? `<div class="pics ${n.imgs.length > 1 ? 'many' : ''}">${n.imgs.map((i) => img(i)).join('')}</div>` : ''}${acts(n)}</div>
    <div class="r"><div class="rs">${replies(n)}</div><form class="say" data-say="${n.id}"><span class="q" hidden></span><textarea rows="1" aria-label="Reply to ${esc(n.person.name)}" placeholder="Reply to ${esc(n.person.name)}">${esc(drafts[n.id] || '')}</textarea><button class="go" aria-label="Send reply" ${drafts[n.id] ? '' : 'disabled'}>${icon('send')}</button></form></div></article>`
  }
]
const replies = (n) =>
  n.thread.length
    ? n.thread.map((r) => `<div class="rep ${r.fresh ? 'fresh' : ''}">${av(data, r.pubkey, 32)}<div><b>${esc(r.person.name)}</b><span class="t">${ago(r.at, data.now)}</span><div class="txt">${r.quote ? `<span class="q">${esc(clip(r.quote, 140))}</span>` : ''}${rich(r.text)}</div></div></div>`).join('')
    : `<p style="color:var(--soft)">${n.partial && n.replies ? `${count(n.replies, 'reply', 'replies')}, not included in this preview.` : 'No replies yet.'}</p>`

let cols = 0
let peek
let pt
const hidePeek = () => (clearTimeout(pt), peek?.remove(), (peek = null))
function render() {
  hidePeek()
  const v = notes()
  const w = innerWidth - (innerWidth < 700 ? 32 : 56)
  feed.className = 'z' + zoom
  $('#title').textContent = `${count(v.length, 'note')}${person ? ` from ${data.people[person].name}` : ''}${query ? ` about “${query}”` : ''}${whole() ? '' : `, ${range()}`}`
  $('#z').value = zoom
  $('#z').setAttribute('aria-valuetext', ['Scan', 'Browse', 'Read'][zoom])
  $$('[data-z]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.z === zoom))
  $('#order').textContent = innerWidth < 700 ? (order === 'busy' ? 'Busiest' : 'Newest') : order === 'busy' ? 'Busiest first' : 'Newest first'
  if (!v.length) return (feed.innerHTML = `<p class="none">Nothing here. <button data-reset>Show everything</button></p>`)
  const max = Math.max(...v.map((n) => n.heat), 1)
  if (zoom === 2) return (feed.innerHTML = v.map((n) => views[2](n)).join(''))
  cols = Math.max(1, Math.min(v.length, Math.floor(w / (zoom ? 310 : 290))))
  feed.replaceChildren(...Array.from({ length: cols }, () => document.createElement('div')))
  const c = [...feed.children]
  v.forEach((n) => c.reduce((a, b) => (b.offsetHeight < a.offsetHeight - 6 ? b : a)).append(el(views[zoom](n, max))))
}
const range = () => {
  const f = (t) => new Date(t * 1000).toLocaleString('en-GB', hi - lo > 7 * 86400 ? { day: 'numeric', month: 'short' } : { weekday: 'short', hour: '2-digit', minute: '2-digit' })
  return to >= hi - 1 && hi - from < 86400 ? `last ${Math.round((hi - from) / HOUR)} hours` : `${f(from)} to ${new Date(from * 1000).toDateString() === new Date(to * 1000).toDateString() ? new Date(to * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : f(to)}`
}

// ------------------------------------------------------------ zoom
// The note under the pointer stays put while everything around it changes size.
let mx = innerWidth / 2
let my = innerHeight / 2
addEventListener('pointermove', (e) => ((mx = e.clientX), (my = e.clientY)), { passive: true })
const top = () => head.getBoundingClientRect().bottom
function anchor() {
  const under = document.elementFromPoint(mx, my)?.closest('[data-note]')
  if (under) return under
  return $$('[data-note]').find((n) => n.getBoundingClientRect().bottom > top() + 40)
}
function setZoom(z, id) {
  z = clamp(z, 0, 2)
  if (z === zoom && !id) return
  hidePeek()
  const a = id ? $(`[data-note="${id}"]`) : anchor()
  const aid = a?.dataset.note
  const ay = a?.getBoundingClientRect().top
  const swap = () => {
    $$('[data-note]').forEach((n) => (n.style.viewTransitionName = ''))
    zoom = z
    render()
    const b = aid && $(`[data-note="${aid}"]`)
    if (b) scrollBy(0, b.getBoundingClientRect().top - (z === 2 ? top() + 12 : Math.max(top() + 12, ay)))
    tag()
  }
  if (reduced || !document.startViewTransition || document.hidden) return swap()
  tag()
  document.startViewTransition(swap).finished.finally(() => $$('[data-note]').forEach((n) => ((n.style.viewTransitionName = ''), (n.style.viewTransitionClass = '')))).catch(() => {})
}
// Only what is on screen gets its own moving snapshot.
function tag() {
  let k = 0
  for (const n of $$('[data-note]')) {
    const r = n.getBoundingClientRect()
    if (r.bottom < top() || r.top > innerHeight || k > 14) continue
    k++
    n.style.viewTransitionName = 'n' + n.dataset.note
    n.style.viewTransitionClass = 'note'
  }
}
let wheel = 0
let cool = 0
addEventListener('wheel', (e) => {
  if (!e.ctrlKey && !e.metaKey) return
  e.preventDefault()
  if (performance.now() < cool) return
  wheel += e.deltaY
  if (Math.abs(wheel) > 24) {
    setZoom(zoom - Math.sign(wheel))
    wheel = 0
    cool = performance.now() + 480
  }
}, { passive: false })

// ------------------------------------------------------------ peek
feed.addEventListener('pointerover', (e) => {
  const b = e.target.closest('.n0')
  if (!b || e.pointerType !== 'mouse') return
  const n = data.byId.get(b.dataset.note)
  heat(n)
  if (peek?.dataset.id === n.id) return
  hidePeek()
  pt = setTimeout(() => {
    const r = b.getBoundingClientRect()
    const best = n.thread.find((x) => x.pubkey !== n.pubkey)
    peek = el(`<div class="peek" data-id="${n.id}">${n.imgs[0] ? img(n.imgs[0]) : ''}${plain(n.text).length > headline(n, 88).length + 4 ? `<div class="txt">${esc(clip(plain(n.text), 240))}</div>` : ''}${best ? `<div class="r">${av(data, best.pubkey, 28, { link: false })}<span class="txt">${esc(clip(plain(best.text), 120))}</span></div>` : ''}</div>`)
    if (!peek.children.length) return (peek = null)
    document.body.append(peek)
    peek.style.left = (r.right + 352 < innerWidth ? r.right + 8 : r.left - 348) + 'px'
    peek.style.top = clamp(r.top - 10, top() + 8, innerHeight - peek.offsetHeight - 12) + 'px'
  }, 380)
})
feed.addEventListener('pointerout', (e) => {
  if (!e.relatedTarget?.closest?.('.n0')) hidePeek()
})
addEventListener('scroll', hidePeek, { passive: true })
// Hovering any note lights its hour on the scale.
function heat(n) {
  $('#bars .hot')?.classList.remove('hot')
  if (n) $$('#bars i')[clamp(Math.floor(((n.at - lo) / (hi - lo)) * bins.length), 0, bins.length - 1)]?.classList.add('hot')
}
feed.addEventListener('pointermove', (e) => {
  const b = e.target.closest('[data-note]')
  heat(b && data.byId.get(b.dataset.note))
})
feed.addEventListener('pointerleave', () => heat())

// ------------------------------------------------------------ people
function profile(pk) {
  if (pk === ME) return
  person = pk
  query = $('#q').value = ''
  const p = data.people[pk]
  const c = data.circle(pk).slice(0, 6)
  const box = $('#person')
  box.innerHTML = `${av(data, pk, 104, { link: false, cls: 'ringed' })}<div><h2>${esc(p.name)}</h2>${p.about ? `<p class="txt">${rich(clip(p.about, 260))}</p>` : ''}${p.nip05 ? `<div class="ad txt">${esc(p.nip05)}</div>` : ''}</div><div class="with">${c.length ? `<span>Talks with</span><div>${c.map((k) => av(data, k, 36)).join('')}</div>` : ''}<button class="pill" data-everyone>${icon('close')}Back to everyone</button></div>`
  box.hidden = false
  if (!pool().length) {
    // Someone who has only replied: show the conversations they joined.
    const ids = new Set(data.repliesOf(pk).map((r) => r.to.id))
    data.postsOf(pk)
    const joined = data.notes.filter((n) => ids.has(n.id))
    person = null
    lo = Math.min(...data.notes.map((n) => n.at))
    hi = data.now
    from = lo
    to = hi
    drawScale()
    zoom = 2
    render()
    feed.innerHTML = joined.map((n) => views[2](n)).join('')
    $('#title').textContent = `${count(joined.length, 'conversation')} ${p.name} joined`
  } else {
    setDomain()
    drawScale()
    if (zoom === 2) zoom = 1
    render()
  }
  scrollTo({ top: 0 })
  size()
}
function everyone() {
  person = null
  $('#person').hidden = true
  query = $('#q').value = ''
  setDomain()
  drawScale()
  render()
  scrollTo({ top: 0 })
}

// ------------------------------------------------------------ input
wire(data, {
  onPerson: profile,
  onReply: (n) => {
    if (zoom < 2) setZoom(2, n.id)
    setTimeout(() => $(`[data-say="${n.id}"] textarea`)?.focus({ preventScroll: true }), zoom < 2 || reduced ? 0 : 60)
  }
})
quoteOnSelect((id, text) => {
  quote[id] = text
  const f = $(`[data-say="${id}"]`)
  $('.q', f).textContent = clip(text, 140)
  $('.q', f).hidden = false
  $('textarea', f).focus()
})
function send(f) {
  const t = $('textarea', f)
  const id = f.dataset.say
  if (!t.value.trim()) return
  const n = data.byId.get(id)
  addReply(data, n, t.value.trim(), quote[id])
  delete drafts[id]
  delete quote[id]
  const rs = $('.rs', f.parentElement)
  rs.innerHTML = replies(n)
  n.thread.forEach((r) => (r.fresh = false))
  rs.scrollTop = rs.scrollHeight
  t.value = ''
  t.style.height = ''
  $('.q', f).hidden = true
  $('.go', f).disabled = true
}
function compose() {
  const d = el(`<dialog aria-label="Write a note"><form method="dialog"><textarea id="draft" aria-label="Your note" placeholder="What’s on your mind?">${esc(drafts.new || '')}</textarea><div class="line"><button class="pill" type="button" data-x>Keep as draft</button><button class="pill dark" ${drafts.new ? '' : 'disabled'}>Post</button></div></form></dialog>`)
  document.body.append(d)
  const t = $('#draft', d)
  t.oninput = () => (drafts.new = t.value, grow(t), ($('.dark', d).disabled = !t.value.trim()))
  $('[data-x]', d).onclick = () => d.close('x')
  $('form', d).onsubmit = () => {
    newNote(data, t.value.trim())
    delete drafts.new
    everyone()
    toast('Posted in this preview only')
  }
  d.onclose = () => d.remove()
  d.showModal()
}
document.addEventListener('click', (e) => {
  const on = (s) => e.target.closest(s)
  let b
  if (on('a')) return
  if ((b = on('[data-z]'))) return setZoom(+b.dataset.z)
  if (on('[data-everyone],[data-reset],#home')) return everyone()
  if (on('#new')) return compose()
  if (on('#order')) return (order = order === 'busy' ? 'new' : 'busy', render(), scrollTo({ top: 0 }))
  if ((b = on('.n0,.n1'))) return setZoom(2, b.dataset.note)
})
document.addEventListener('submit', (e) => {
  if (e.target.matches('[data-say]')) (e.preventDefault(), send(e.target))
})
document.addEventListener('input', (e) => {
  const t = e.target
  if (t.id === 'z') return setZoom(+t.value)
  if (t.id === 'q') return (query = t.value.trim(), render())
  const f = t.closest('[data-say]')
  if (f) (drafts[f.dataset.say] = t.value, grow(t), ($('.go', f).disabled = !t.value.trim()))
})
function stepNote(d) {
  const v = $$('[data-note]')
  const line = top() + 14
  const i = v.findIndex((n) => Math.abs(n.getBoundingClientRect().top - line) < 8)
  const next = i >= 0 ? v[clamp(i + d, 0, v.length - 1)] : d > 0 ? v.find((n) => n.getBoundingClientRect().top > line) : v.findLast((n) => n.getBoundingClientRect().top < line)
  if (next) scrollBy({ top: next.getBoundingClientRect().top - top() - 12, behavior: reduced ? 'auto' : 'smooth' })
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && e.target.matches('[data-say] textarea')) return (e.preventDefault(), send(e.target.form))
  if (e.key === 'Escape' && !$('dialog[open]')) {
    if (typing(e)) return e.target.id === 'q' && query ? (e.target.value = query = '', render()) : e.target.blur()
    if (zoom === 2) return setZoom(1)
    if (!$('#person').hidden) return everyone()
  }
  if (typing(e) || $('dialog[open]')) return
  const k = { '+': () => setZoom(zoom + 1), '=': () => setZoom(zoom + 1), '-': () => setZoom(zoom - 1), 1: () => setZoom(0), 2: () => setZoom(1), 3: () => setZoom(2), '/': () => $('#q').focus(), n: compose }[e.key] || (zoom === 2 && { j: () => stepNote(1), k: () => stepNote(-1) }[e.key])
  if (k) (e.preventDefault(), k())
})

// Drag a handle, drag the window, or draw a new one on the bars.
const scale = $('#scale')
let raf = 0
const apply = () => {
  drawWin()
  cancelAnimationFrame(raf)
  raf = requestAnimationFrame(render)
}
scale.addEventListener('pointerdown', (e) => {
  if (e.button) return
  const r = scale.getBoundingClientRect()
  const time = (x) => lo + clamp((x - r.left) / r.width, 0, 1) * (hi - lo)
  const least = (hi - lo) / 24
  const grip = e.target.closest('.grip')
  const mode = grip ? (grip.classList.contains('a') ? 'a' : 'b') : e.target.id === 'win' && !whole() ? 'move' : 'draw'
  const t0 = time(e.clientX)
  const [f0, e0] = [from, to]
  let moved = false
  e.preventDefault()
  grip?.focus()
  scale.setPointerCapture(e.pointerId)
  const move = (ev) => {
    if (!moved && Math.abs(ev.clientX - e.clientX) < 5) return
    moved = true
    const t = time(ev.clientX)
    if (mode === 'a') from = Math.min(t, to - least)
    if (mode === 'b') to = Math.max(t, from + least)
    if (mode === 'move') {
      const d = clamp(t - t0, lo - f0, hi - e0)
      from = f0 + d
      to = e0 + d
    }
    if (mode === 'draw') {
      from = clamp(Math.min(t, t0), lo, hi - least)
      to = Math.max(t, t0, from + least)
    }
    apply()
  }
  const end = () => {
    scale.removeEventListener('pointermove', move)
    scale.removeEventListener('pointerup', end)
    scale.removeEventListener('pointercancel', end)
    if (!moved && !grip) (from = lo, to = hi, apply()) // a plain click clears the window
    scrollTo({ top: 0 })
  }
  scale.addEventListener('pointermove', move)
  scale.addEventListener('pointerup', end)
  scale.addEventListener('pointercancel', end)
})
$$('.grip').forEach((g, i) =>
  g.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1, PageDown: -6, PageUp: 6 }[e.key]
    const s = (hi - lo) / 48
    if (e.key === 'Home') i ? (to = from + 2 * s) : (from = lo)
    else if (e.key === 'End') i ? (to = hi) : (from = to - 2 * s)
    else if (!d) return
    else if (i) to = clamp(to + d * s, from + 2 * s, hi)
    else from = clamp(from + d * s, lo, to - 2 * s)
    e.preventDefault()
    apply()
  })
)
const size = () => document.documentElement.style.setProperty('--hh', head.offsetHeight + 'px')
let iw = innerWidth
addEventListener('resize', () => {
  size()
  if (innerWidth === iw) return
  iw = innerWidth
  drawScale()
  if (zoom < 2) render()
})
$('#new').innerHTML = `${icon('pen')}<span>New note</span>`
setDomain()
drawScale()
render()
size()
document.fonts.ready.then(() => (render(), size()))
