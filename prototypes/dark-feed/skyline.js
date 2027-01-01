import { $, $$, el, esc, load, icon, av, acts, act, zap, wire, ago, summary, rich, clip, plain, count, compact, clamp, toast, quoteOnSelect, addReply, newNote, typing, grow, compareStrip, reduced, FILTERS, SORTS, pick, palette, flipTheme, theme, dayName, sized, ME } from './kit.js'
import { makeBoard } from './board.js'
import { skyline } from './skyline-view.js'
import { paintLogo } from './logos.js'

compareStrip('skyline')
const data = await load()
const s = { filter: 'all', sort: 'latest', view: 'feed', person: null }
const open = new Set()
const drafts = {}
const quotes = {}
let trail = []
let at = null // the row the keyboard is on
const ICON = { all: 'home', talk: 'reply', photo: 'photo', quiet: 'quiet', saved: 'save' }
const name = (pk) => data.people[pk].name
const list = () => (s.person ? data.postsOf(s.person) : pick(data, s.filter, s.sort))
const smooth = reduced ? 'auto' : 'smooth'
const by = (pk) => (pk === ME ? '<b>You</b>' : `<button data-person="${pk}">${esc(name(pk))}</button>`)
const time = (t) => `<span class="num">${ago(t, data.now)}</span>`
const item = (id) => $(`.item[data-id="${id}"]`)

// ------------------------------------------------------------ rows that open in place
const re = (r) => `<div class="re ${r.fresh ? 'fresh' : ''}">${av(data, r.pubkey, 34)}<div><div class="nh">${by(r.pubkey)}${time(r.at)}</div>${r.quote ? `<span class="q">${esc(clip(r.quote, 140))}</span>` : ''}<div class="txt">${rich(r.text)}</div></div></div>`
const beyond = (n) => (n.replies > n.thread.length ? `<p class="beyond">${n.replies - n.thread.length} more on Nostr that this preview didn’t load</p>` : '')
function full(n) {
  const l = plain(n.text).length
  const size = n.text.trim().split('\n').length > 4 ? '' : l < 70 ? 'big' : l < 180 ? 'mid' : ''
  const d = drafts[n.id] || ''
  return `<div class="full"><div class="left">${n.text.trim() ? `<div class="body txt ${size}" data-quote="${n.id}">${rich(n.text)}</div>` : ''}${n.imgs.length ? `<div class="pics">${n.imgs.map((i) => sized(i, 520)).join('')}</div>` : ''}${acts(n)}</div>
    <div class="talk3">${n.thread.length ? `<div class="res">${n.thread.map(re).join('')}${beyond(n)}</div>` : ''}<form class="say" data-say="${n.id}">${quotes[n.id] ? `<span class="q">${esc(clip(quotes[n.id], 140))}</span>` : ''}<textarea rows="1" aria-label="Reply to ${esc(name(n.pubkey))}" placeholder="Reply to ${esc(name(n.pubkey))}">${esc(d)}</textarea><button class="go" aria-label="Send reply" ${d.trim() ? '' : 'disabled'}>${icon('send')}</button></form></div></div>`
}
function row(n) {
  const on = open.has(n.id)
  const t = summary(n, 170)
  return `<article class="item ${on ? 'open' : ''} ${at === n.id ? 'at' : ''}" data-id="${n.id}"><div class="row">${av(data, n.pubkey, 44)}<div class="nh">${by(n.pubkey)}${time(n.at)}</div><span class="t ${t.length < 60 ? 'big' : ''}">${esc(t)}</span><span class="thumbs">${n.imgs.slice(0, 2).map((i) => `<img src="${i.src}" alt="" loading="lazy">`).join('')}</span><span class="meter">${n.replies ? count(n.replies, 'reply', 'replies') : ''}</span><button data-toggle aria-expanded="${on}" aria-label="${on ? 'Close' : 'Open'} this note" class="chev">${icon('chev')}</button></div>${on ? full(n) : ''}</article>`
}
const redraw = (n) => item(n.id)?.replaceWith(el(row(n)))
function toggle(id, want = !open.has(id)) {
  if (want === open.has(id)) return
  want ? open.add(id) : open.delete(id)
  at = id
  $$('.item.at').forEach((x) => x.classList.remove('at'))
  redraw(data.byId.get(id))
  sky.focus(want ? id : null)
}

// ------------------------------------------------------------ page
let tip
const sky = skyline($('#sky canvas'), data, {
  onPick: (n) => go(n.id),
  onHover: (n, x, y) => {
    if (!n) return (tip?.remove(), (tip = null))
    if (!tip) document.body.append((tip = el('<div class="tip glass"></div>')))
    if (tip.dataset.id !== n.id) { tip.dataset.id = n.id; tip.innerHTML = `<b>${esc(name(n.pubkey))}<span class="num">${count(n.replies, 'reply', 'replies')}</span></b><span class="c">${esc(summary(n, 110))}</span>` }
    tip.style.left = clamp(x, 152, innerWidth - 152) + 'px'
    tip.style.top = Math.max(y, 150) + 'px'
  }
})
const drawBoard = makeBoard(data, $('#board'), { onOpen: (n) => { set({ view: 'feed', filter: 'all' }, false); go(n.id) } })
function render() {
  const ns = list()
  const board = s.view === 'board' && !s.person
  const cur = (k) => (!s.person && s.filter === k ? 'aria-current="true"' : '')
  $('#nav').innerHTML = FILTERS.map(([k, t]) => `<button data-filter="${k}" ${cur(k)}>${t}</button>`).join('')
  $('#tabs').innerHTML = FILTERS.map(([k, t]) => `<button data-filter="${k}" ${cur(k)} aria-label="${t}">${icon(ICON[k])}</button>`).join('')
  $('#tools').innerHTML = `<button class="pill ic" data-find aria-label="Search" title="Search (/)">${icon('search')}</button><button class="pill" data-view="${board ? 'feed' : 'board'}" aria-label="${board ? 'Feed' : 'Board'}">${icon(board ? 'feed' : 'board')}<span class="lab">${board ? 'Feed' : 'Board'}</span></button>`
  $('#title').textContent = s.person ? 'Notes' : FILTERS.find((f) => f[0] === s.filter)[1]
  $('#sorts').innerHTML = s.person ? '' : SORTS.map(([k, t]) => `<button class="pill sm" data-sort="${k}" aria-pressed="${s.sort === k}">${t}</button>`).join('')
  $('#sky').hidden = board || !!s.person
  $('#write').hidden = board || !!s.person || s.filter !== 'all'
  $('#list').hidden = board
  $('#board').hidden = !board
  $('#who').innerHTML = s.person ? profile(s.person) : ''
  if (board) return drawBoard(ns)
  let day = ''
  $('#feed').innerHTML = ns.map((n) => {
    const d = s.sort === 'latest' || s.person ? dayName(n.at, data.now) : ''
    const head = d && d !== day ? `<h3 class="day">${d}</h3>` : ''
    day = d
    return head + row(n)
  }).join('') || `<p class="empty">${s.filter === 'saved' ? 'Press S on any note to keep it here.' : 'Nothing here right now.'}</p>`
}
function profile(pk) {
  const p = data.people[pk]
  const ps = data.postsOf(pk)
  const sum = (k) => compact(ps.reduce((a, n) => a + (n[k] || 0), 0))
  const circle = data.circle(pk).slice(0, 9)
  return `${av(data, pk, 124, { link: false })}<div><button class="pill sm" data-back style="margin:0 0 14px -4px">${icon('back')}Back</button><h2>${esc(p.name)}</h2>${p.nip05 ? `<span class="ad">${esc(p.nip05)}</span>` : ''}</div>
    ${ps.length ? `<div class="stats"><div><b>${ps.length}</b>${ps.length === 1 ? 'note' : 'notes'}</div><div><b>${sum('cheers')}</b>likes</div><div><b>${sum('sats')}</b>sats</div></div>` : '<span></span>'}
    <div class="bio" style="grid-column:1/-1">${p.about ? `<p class="txt" style="margin:0">${rich(clip(p.about, 300))}</p>` : ''}${circle.length ? `<div class="circle">Talks with ${circle.map((k) => av(data, k, 36)).join('')}</div>` : ''}</div>`
}
function set(o, top = true) {
  if (!o.person) trail = []
  Object.assign(s, { person: null }, o)
  render()
  if (top) scrollTo(0, 0)
}
function person(pk) {
  if (pk === ME || pk === s.person) return
  trail.push({ person: s.person, y: scrollY, view: s.view })
  s.person = pk
  render()
  scrollTo(0, 0)
  if (!reduced) $('#who').animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' })
}
function back() {
  const t = trail.pop() || { person: null, y: 0, view: 'feed' }
  Object.assign(s, { person: t.person, view: t.view })
  render()
  scrollTo(0, t.y)
}
const land = (id, behavior = smooth) => { const o = item(id); if (o) scrollTo({ top: o.getBoundingClientRect().top + scrollY - 126, behavior }) }
function go(id) {
  if (!item(id)) set({ view: 'feed', filter: 'all' }, false)
  toggle(id, true)
  land(id)
}

// ------------------------------------------------------------ actions
function reply(n) {
  go(n.id)
  redraw(n)
  const t = $(`[data-say="${n.id}"] textarea`)
  t.focus({ preventScroll: true })
}
wire(data, { onPerson: person, onReply: reply, onSave: () => s.filter === 'saved' && !s.person && render() })
quoteOnSelect((id, t) => { quotes[id] = t; redraw(data.byId.get(id)); $(`[data-say="${id}"] textarea`).focus({ preventScroll: true }) })
function send(f) {
  const n = data.byId.get(f.dataset.say)
  const v = $('textarea', f).value.trim()
  if (!v) return
  addReply(data, n, v, quotes[n.id])
  delete drafts[n.id]
  delete quotes[n.id]
  redraw(n)
  n.thread.at(-1).fresh = false
  const r = $('.res', item(n.id))
  r.scrollTop = r.scrollHeight
  $(`[data-say="${n.id}"] textarea`).focus({ preventScroll: true })
  sky.rebuild()
}
function publish() {
  const t = $('#new')
  if (!t.value.trim()) return
  newNote(data, t.value.trim())
  t.value = ''
  grow(t)
  $('#write button').disabled = true
  t.blur()
  set({ filter: 'all', sort: 'latest', view: 'feed' }, false)
  sky.rebuild()
  totals()
  toast('Posted in this preview only')
}
const write = () => { if (s.person || s.filter !== 'all' || s.view === 'board') set({ filter: 'all', view: 'feed' }); $('#new').focus(); $('#write').scrollIntoView({ block: 'center', behavior: smooth }) }
const view = (v) => set({ view: v })
const find = palette(data, {
  onPerson: person,
  onNote: (n) => go(n.id),
  commands: () => [
    { label: 'Write a note', key: 'N', icon: 'pen', run: write },
    s.view === 'feed' ? { label: 'Switch to the board', key: 'B', icon: 'board', run: () => view('board') } : { label: 'Switch to the feed', key: 'B', icon: 'feed', run: () => view('feed') },
    ...(open.size ? [{ label: 'Close every open note', icon: 'close', run: () => { open.clear(); sky.focus(null); render() } }] : []),
    ...FILTERS.map(([k, t]) => ({ label: `Go to ${t}`, icon: ICON[k], run: () => set({ filter: k }) })),
    { label: theme() === 'dark' ? 'Use light mode' : 'Use dark mode', icon: 'sun', run: flipTheme }
  ]
})
document.addEventListener('click', (e) => {
  const on = (q) => e.target.closest(q)
  let b
  if ((b = on('[data-filter]'))) return set({ filter: b.dataset.filter })
  if ((b = on('[data-sort]'))) return set({ sort: b.dataset.sort }, false)
  if ((b = on('[data-view]'))) return view(b.dataset.view)
  if (on('[data-find]')) return find()
  if (on('[data-back]')) return back()
  if (on('#logo')) return s.person || s.filter !== 'all' || s.view === 'board' ? set({ filter: 'all', view: 'feed' }) : scrollTo({ top: 0, behavior: smooth })
  if ((b = on('.row')) && getSelection().isCollapsed) {
    const id = b.closest('.item').dataset.id
    const key = document.activeElement?.matches?.('[data-toggle]')
    toggle(id)
    if (key) $('[data-toggle]', item(id)).focus({ preventScroll: true })
  }
})
document.addEventListener('submit', (e) => { e.preventDefault(); e.target.id === 'write' ? publish() : send(e.target) })
document.addEventListener('input', (e) => {
  const f = e.target.closest('form')
  if (!f || e.target.tagName !== 'TEXTAREA') return
  grow(e.target)
  $('button', f).disabled = !e.target.value.trim()
  if (f.dataset.say) drafts[f.dataset.say] = e.target.value
})
document.addEventListener('keydown', (e) => {
  const f = e.target.closest?.('form')
  if (e.key === 'Enter' && f && e.target.tagName === 'TEXTAREA' && !e.shiftKey && (f.dataset.say || e.metaKey || e.ctrlKey)) return (e.preventDefault(), f.requestSubmit())
  if (e.key === 'Escape') {
    if (f) return e.target.blur()
    if (at && open.has(at)) return toggle(at, false)
    return s.person && back()
  }
  if (typing(e)) return
  const step = { j: 1, k: -1 }[e.key]
  if (step && !$('#list').hidden) {
    // Moving on closes the note you were in, so one conversation is open at a time.
    const ids = $$('.item').map((x) => x.dataset.id)
    const i = ids.indexOf(at)
    const id = ids[i < 0 ? 0 : clamp(i + step, 0, ids.length - 1)]
    if (at && at !== id && item(at)) toggle(at, false)
    toggle(id, true)
    at = id
    return land(id)
  }
  if (e.key === 'n') return (e.preventDefault(), write())
  if (e.key === 'b') return view(s.view === 'feed' ? 'board' : 'feed')
  const n = at && data.byId.get(at)
  if (!n || $('#list').hidden) return
  if (e.key === 'r') (e.preventDefault(), reply(n))
  if (e.key === 'l') act(data, n, 'like')
  if (e.key === 's') act(data, n, 'save')
  if (e.key === 'z') zap(n, 21)
})
function totals() {
  const r = data.notes.reduce((a, n) => a + n.thread.length, 0)
  const voices = new Set(data.notes.flatMap((n) => [n.pubkey, ...n.thread.map((x) => x.pubkey)])).size
  const top = pick(data, 'all', 'busy')[0]
  $('#big').innerHTML = `${data.notes.length}<small>notes in two days</small>`
  $('#sum').innerHTML = `<b>${voices} people</b> and <b>${r} replies</b>. The most went to <b>${esc(name(top.pubkey))}</b>.`
}
$('#me').innerHTML = av(data, ME, 44)
totals()
paintLogo()
// Start with the liveliest recent conversation already open.
const first = pick(data, 'talk', 'latest')[0]
open.add(first.id)
at = first.id
render()
