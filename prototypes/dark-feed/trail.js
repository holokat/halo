import { $, $$, el, esc, load, icon, av, acts, act, zap, wire, ago, rich, plain, clip, clamp, toast, quoteOnSelect, addReply, newNote, typing, grow, compareStrip, FILTERS, SORTS, pick, palette, flipTheme, theme, matches, reduced, ME } from './kit.js'
import { ICON, by, time, thread, say, facts, faces, about, lead } from './bits.js'
import { paintLogo } from './logos.js'

compareStrip('trail')
const data = await load()
const host = $('#panes')
const drafts = {}
const quotes = {}
const name = (pk) => (pk === ME ? 'You' : data.people[pk].name)
let feed = { type: 'feed', filter: 'all', sort: 'latest' }
let path = [feed] // the trail, oldest first
let at = 0 // the leftmost pane shown in full
let hot = 0 // the pane the keyboard is in

// ------------------------------------------------------------ what a pane holds
const pics = (n) => (n.imgs.length ? `<div class="pics">${n.imgs.slice(0, 3).map((i) => `<img src="${i.src}" width="${i.w}" height="${i.h}" alt="Photo attached to this note" loading="lazy" style="flex-grow:${(i.w / i.h).toFixed(2)}">`).join('')}</div>` : '')
const item = (n, who = true) => `<article class="item" data-id="${n.id}" tabindex="-1">${av(data, n.pubkey, 44)}<div class="nh">${by(data, n.pubkey)}${time(data, n.at)}</div>${n.text.trim() ? `<div class="txt ${plain(n.text).length < 64 ? 'big' : ''} ${n.text.length > 320 ? 'fold' : ''}">${rich(n.text)}</div>` : ''}${pics(n)}${acts(n)}</article>`
const notesOf = (p) => (p.type === 'feed' ? pick(data, p.filter, p.sort) : p.type === 'tag' ? data.notes.filter((n) => matches(n, p.tag)) : p.type === 'person' ? data.postsOf(p.pk) : [])
const KIND = {
  feed: (p) => ({
    icon: ICON[p.filter], label: FILTERS.find((f) => f[0] === p.filter)[1],
    html: `<h1>${FILTERS.find((f) => f[0] === p.filter)[1]}</h1><div class="lists">${FILTERS.map(([k, t]) => `<button data-filter="${k}" ${p.filter === k ? 'aria-current="true"' : ''}>${t}</button>`).join('')}</div>${notesOf(p).map((n) => item(n)).join('') || `<p class="empty">${p.filter === 'saved' ? 'Press S on any note to keep it here.' : 'Nothing here right now.'}</p>`}`
  }),
  note: (p) => {
    const n = data.byId.get(p.id)
    const l = plain(n.text).length
    return {
      face: n.pubkey, label: lead(n, 40), foot: say(data, n, drafts[n.id], quotes[n.id]),
      html: `<div class="note1"><div class="head">${av(data, n.pubkey, 52)}<div class="nh">${by(data, n.pubkey)}${time(data, n.at)}</div></div><div class="txt ${l < 90 ? 'big1' : l < 240 ? 'big2' : 'big3'}" data-quote="${n.id}">${rich(n.text)}</div>${n.imgs.length ? `<div class="shots">${n.imgs.map((i) => `<img src="${i.src}" width="${i.w}" height="${i.h}" alt="Photo attached to this note">`).join('')}</div>` : ''}${acts(n)}</div><h2>${n.replies ? `${n.replies} ${n.replies === 1 ? 'reply' : 'replies'}` : 'No replies yet'}</h2><div class="res">${n.replies ? thread(data, n) : ''}</div>`
    }
  },
  person: ({ pk }) => {
    const reps = data.repliesOf(pk)
    const posts = data.postsOf(pk)
    return {
      face: pk, label: name(pk),
      html: `<div class="me">${av(data, pk, 132, { link: false })}<h1>${esc(name(pk))}</h1>${data.people[pk].nip05 ? `<span class="ad">${esc(data.people[pk].nip05)}</span>` : ''}${about(data, pk) ? `<p class="txt">${about(data, pk)}</p>` : ''}${facts(data, pk)}</div>
        ${data.circle(pk).length ? `<h2>Talks with</h2><div class="facerow">${faces(data, pk, 48)}</div>` : ''}
        ${posts.length ? `<h2>Notes</h2>${posts.map((n) => item(n)).join('')}` : ''}
        ${reps.length ? `<h2>Replies to others</h2>${reps.map((r) => `<button class="li" data-open="${r.to.id}"><b>${esc(clip(plain(r.text), 110))}</b>To ${esc(name(r.to.pubkey))}, ${ago(r.at, data.now)}</button>`).join('')}` : ''}`
    }
  },
  tag: (p) => ({ icon: 'search', label: p.tag, html: `<h1>${esc(p.tag)}</h1>${notesOf(p).map((n) => item(n)).join('') || '<p class="empty">Nobody else has used this here.</p>'}` }),
  write: () => ({ icon: 'pen', label: 'New note', html: `<form class="new1" data-new><textarea aria-label="Write a note" placeholder="What’s on your mind?">${esc(drafts.new || '')}</textarea><button class="pill pri" ${drafts.new?.trim() ? '' : 'disabled'}>Post</button></form>` })
}
const mark = (v, size) => (v.face ? av(data, v.face, size, { link: false }) : `<span class="ic">${icon(v.icon)}</span>`)
function make(p, i) {
  const v = (p.v = KIND[p.type](p))
  return el(`<section class="pane" data-pane="${i}" aria-label="${esc(v.label)}"><button class="spine" data-back="${i}" aria-label="Back to ${esc(v.label)}">${mark(v, 36)}<span>${esc(v.label)}</span></button><div class="in" tabindex="-1">${v.html}</div>${i ? `<button class="x" data-shut="${i}" aria-label="Close this and everything after it">${icon('close')}</button>` : ''}${v.foot || ''}</section>`)
}

// ------------------------------------------------------------ where the panes stand
const shape = () => {
  const vw = host.clientWidth
  const cols = vw >= 2300 ? 4 : vw >= 1500 ? 3 : vw >= 980 ? 2 : 1
  return { vw, cols, sp: cols === 1 ? 0 : 62 }
}
function place() {
  const { vw, cols, sp } = shape()
  at = clamp(at, 0, Math.max(0, path.length - cols))
  const step = Math.min(sp, (vw * 0.2) / Math.max(1, at))
  const shown = Math.min(cols, path.length)
  const w = (vw - step * at) / shown
  host.style.setProperty('--sp', step + 'px')
  $$('.pane', host).forEach((o, i) => {
    const gone = i >= at + shown
    o.style.setProperty('--w', (i < at ? Math.max(w, step) : w) + 'px')
    o.style.setProperty('--x', (i < at ? i * step : gone ? vw : at * step + (i - at) * w) + 'px')
    o.classList.toggle('tucked', i < at)
    o.inert = gone
    $('.in', o).inert = i < at
  })
  $('#crumbs').innerHTML = path.map((p, i) => `${i ? icon('next') : ''}<button data-back="${i}" ${i >= at && i < at + shown ? 'aria-current="true"' : ''}>${mark(p.v, 32)}<span>${esc(p.v.label)}</span></button>`).join('')
  const c = $$('#crumbs button').at(at + shown - 1)
  if (c) $('#crumbs').scrollTo({ left: c.offsetLeft + c.offsetWidth - $('#crumbs').clientWidth + 20 })
  // Mark the thing in each pane that led to the next one.
  path.forEach((p, i) => {
    const next = path[i + 1]
    $$('.item', host.children[i]).forEach((o) => o.classList.toggle('from', next?.type === 'note' && next.id === o.dataset.id))
  })
}
function step(i, p) {
  const same = path[i + 1]
  if (same && same.type === p.type && same.id === p.id && same.pk === p.pk && same.tag === p.tag) { hot = i + 1; at = Math.max(at, i + 2 - shape().cols); return place() }
  path.length = i + 1
  while (host.children.length > i + 1) host.lastChild.remove()
  path.push(p)
  const o = make(p, i + 1)
  o.classList.add('new')
  host.append(o)
  hot = i + 1
  at = path.length - shape().cols
  place()
}
function redo(i) {
  const old = host.children[i]
  const y = $('.in', old).scrollTop
  const o = make(path[i], i)
  old.replaceWith(o)
  $('.in', o).scrollTop = y
  place()
}
const shut = (i) => {
  if (i < 1) return
  path.length = i
  while (host.children.length > i) host.lastChild.remove()
  hot = i - 1
  at = path.length - shape().cols
  place()
}
const back = (i) => { hot = i; at = i < at ? i : Math.max(at, i + 1 - shape().cols); place() }
const paneOf = (o) => { const p = o?.closest?.('.pane'); return p ? $$('.pane', host).indexOf(p) : hot }
function list(k) {
  path[0] = feed = { ...feed, filter: k }
  path.length = 1
  at = hot = 0
  host.replaceChildren(make(feed, 0))
  place()
}
let from
for (const t of ['pointerdown', 'click', 'keydown']) document.addEventListener(t, (e) => { if (e.target.closest?.('.pane')) from = paneOf(e.target); else if (e.target.closest?.('.pal')) from = path.length - 1 }, true)
const open = (n, i = from ?? hot) => step(clamp(i, 0, path.length - 1), { type: 'note', id: n.id })
const person = (pk, i = from ?? hot) => pk !== ME && step(clamp(i, 0, path.length - 1), { type: 'person', pk })
const write = () => (path.at(-1).type === 'write' ? $('.new1 textarea').focus() : (step(path.length - 1, { type: 'write' }), $('.new1 textarea').focus({ preventScroll: true })))
function reply(n, quote) {
  if (quote) quotes[n.id] = quote
  let i = path.findIndex((p) => p.type === 'note' && p.id === n.id)
  if (i < 0) (open(n), (i = path.length - 1))
  else (back(i), quote && redo(i))
  $('.say textarea', host.children[i]).focus({ preventScroll: true })
}
wire(data, { onPerson: (pk) => person(pk), onReply: (n) => reply(n), onSave: () => feed.filter === 'saved' && redo(0) })
quoteOnSelect((id, t) => reply(data.byId.get(id), t))
const find = palette(data, {
  onPerson: (pk) => person(pk, path.length - 1),
  onNote: (n) => open(n, path.length - 1),
  commands: () => [
    { label: 'Write a note', key: 'N', icon: 'pen', run: write },
    ...FILTERS.map(([k, t]) => ({ label: `Go to ${t}`, icon: ICON[k], run: () => list(k) })),
    ...SORTS.map(([k, t]) => ({ label: `Order by ${t.toLowerCase()}`, icon: 'feed', run: () => ((feed.sort = k), list(feed.filter)) })),
    { label: theme() === 'dark' ? 'Use light mode' : 'Use dark mode', icon: 'sun', run: flipTheme }
  ]
})
function send(f) {
  const t = $('textarea', f)
  const v = t.value.trim()
  if (!v) return
  if (f.dataset.new !== undefined) {
    delete drafts.new
    newNote(data, v)
    feed.sort = 'latest'
    list('all')
    return toast('Posted in this preview only')
  }
  const n = data.byId.get(f.dataset.say)
  const i = paneOf(f)
  addReply(data, n, v, quotes[n.id])
  delete drafts[n.id]
  delete quotes[n.id]
  redo(i)
  n.thread.at(-1).fresh = false
  $('.in', host.children[i]).scrollTo({ top: 1e6, behavior: reduced ? 'instant' : 'smooth' })
  $('.say textarea', host.children[i]).focus({ preventScroll: true })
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
  if (on('#logo')) return list('all')
  if (on('[data-find]')) return find()
  if (on('[data-write]')) return write()
  if ((b = on('[data-filter]'))) return list(b.dataset.filter)
  if ((b = on('[data-shut]'))) return shut(+b.dataset.shut)
  if ((b = on('[data-back]'))) return back(+b.dataset.back)
  if ((b = on('[data-open]'))) return open(data.byId.get(b.dataset.open))
  if ((b = on('.pane .tag'))) return step(paneOf(b), { type: 'tag', tag: b.textContent.trim().toLowerCase() })
  if (on('a') || !getSelection().isCollapsed) return
  if ((b = on('.item'))) return open(data.byId.get(b.dataset.id))
  if ((b = on('.pane'))) hot = paneOf(b)
})
// Sideways swipes and scrolls walk the trail.
let push = 0, still
host.addEventListener('wheel', (e) => {
  if (Math.abs(e.deltaX) < Math.abs(e.deltaY) * 1.5) return
  e.preventDefault()
  clearTimeout(still)
  still = setTimeout(() => (push = 0), 160)
  if (push === null) return
  push += e.deltaX
  if (Math.abs(push) > 90) (back2(Math.sign(push)), (push = null))
}, { passive: false })
const back2 = (d) => { at = clamp(at + d, 0, Math.max(0, path.length - shape().cols)); hot = clamp(hot, at, at + shape().cols - 1); place() }
let x0 = null
host.addEventListener('touchstart', (e) => (x0 = [e.touches[0].clientX, e.touches[0].clientY]), { passive: true })
host.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - x0[0]; if (Math.abs(dx) > 70 && Math.abs(e.changedTouches[0].clientY - x0[1]) < 50) back2(dx < 0 ? 1 : -1) }, { passive: true })
const mine = (o) => (o.contains(document.activeElement) && document.activeElement.matches('.item') ? document.activeElement : $('.from', o))
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('textarea') && !e.isComposing && (e.target.form.dataset.new !== undefined ? e.metaKey || e.ctrlKey : !e.shiftKey)) return (e.preventDefault(), send(e.target.form))
  if (e.key === 'Escape') return e.target.matches('textarea') && path.at(-1).type !== 'write' ? e.target.blur() : shut(path.length - 1)
  if (typing(e)) return
  const o = host.children[hot]
  if (e.key === 'ArrowRight' && hot < path.length - 1) return (e.preventDefault(), back(hot + 1), $('.in', host.children[hot]).focus({ preventScroll: true }))
  if (e.key === 'ArrowLeft' && hot > 0) return (e.preventDefault(), back(hot - 1), $('.in', host.children[hot]).focus({ preventScroll: true }))
  const d = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 }[e.key]
  if (d) {
    // Up and down run through the list the current note came from, updating the pane beside it.
    const i = path[hot].type === 'note' && hot ? hot - 1 : hot
    const all = $$('.item', host.children[i])
    if (!all.length) return
    e.preventDefault()
    const now = all.indexOf($('.from', host.children[i]))
    const next = all[clamp(now + d, 0, all.length - 1)]
    open(data.byId.get(next.dataset.id), i)
    const box = $('.in', host.children[i])
    return box.scrollTo({ top: next.offsetTop - box.clientHeight * 0.22, behavior: reduced ? 'instant' : 'smooth' })
  }
  if (e.key === 'n') return (e.preventDefault(), write())
  const id = path[hot].type === 'note' ? path[hot].id : mine(o)?.dataset.id
  const n = id && data.byId.get(id)
  if (!n) return
  if (e.key === 'r') (e.preventDefault(), reply(n))
  if (e.key === 'l') act(data, n, 'like')
  if (e.key === 's') act(data, n, 'save')
  if (e.key === 'z') zap(n, 21)
})
new ResizeObserver(place).observe(host)
$('[data-find]').innerHTML = icon('search')
$('[data-write]').innerHTML = icon('pen')
paintLogo()
host.append(make(feed, 0))
// On a wide screen start one step in, so the space is used from the first second.
if (shape().cols > 1) {
  const n = pick(data, 'talk', 'latest')[0]
  open(n, 0)
  if (shape().cols > 2) person(n.pubkey, 1)
  $$('.pane', host).forEach((o) => o.classList.remove('new'))
}
place()
hot = 0
