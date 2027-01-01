import { $, $$, el, esc, load, icon, av, acts, act, zap, wire, ago, summary, rich, clip, plain, count, compact, clamp, toast, quoteOnSelect, addReply, newNote, typing, grow, compareStrip, reduced, FILTERS, SORTS, pick, newFaces, palette, flipTheme, theme, dayName, sized, ME } from './kit.js'
import { makeBoard } from './board.js'
import { constellation } from './constellation.js'
import { paintLogo } from './logos.js'

compareStrip('orbit')
const data = await load()
const app = $('#app')
const scroll = $('#scroll')
const s = { filter: 'all', sort: 'latest', view: 'feed', only: null, sel: null }
let page = { type: 'home' }
let trail = []
let quote = ''
const drafts = {}
const open = new Set()
const ICON = { all: 'home', talk: 'reply', photo: 'photo', quiet: 'quiet', saved: 'save' }
const name = (pk) => data.people[pk].name
const list = () => (s.only ? data.postsOf(s.only) : pick(data, s.filter, s.sort))
const narrow = () => innerWidth <= 1060
const smooth = reduced ? 'auto' : 'smooth'
const by = (pk) => (pk === ME ? '<b>You</b>' : `<button data-person="${pk}">${esc(name(pk))}</button>`)
const time = (at) => `<span class="num">${ago(at, data.now)}</span>`

// ------------------------------------------------------------ feed
const scale = (n) => {
  const l = plain(n.text).length
  return n.text.trim().split('\n').length > 4 ? '' : l < 60 ? 'big' : l < 150 ? 'mid' : ''
}
const words = (n, fold) => (n.text.trim() ? `<div class="body txt ${scale(n)} ${fold ? 'fold' : ''}" data-quote="${n.id}">${rich(n.text)}</div>` : '')
function row(n) {
  const long = n.text.length > 520 && !open.has(n.id)
  const others = [...new Set(n.thread.map((r) => r.pubkey).reverse())].filter((k) => k !== n.pubkey && k !== ME).slice(0, 3)
  const many = n.imgs.length > 1
  return `<article class="note card ${s.sel === n.id ? 'on' : ''}" data-id="${n.id}" tabindex="-1">
    <header>${av(data, n.pubkey, 44)}<div class="nh">${by(n.pubkey)}${time(n.at)}</div></header>
    ${words(n, long)}${long ? '<button class="more" data-more>Show all</button>' : ''}
    ${n.imgs.length ? `<div class="pics ${many ? 'many' : 'one'}">${n.imgs.map((i) => sized(i, many ? 230 : 520)).join('')}</div>` : ''}
    <div class="foot">${acts(n)}${n.replies ? `<button class="last" aria-label="Open ${count(n.replies, 'reply', 'replies')}"><span class="pile">${others.map((k) => av(data, k, 26, { link: false })).join('')}</span></button>` : ''}</div></article>`
}
const drawBoard = makeBoard(data, $('#board'), { onOpen: (n) => select(n.id) })
function render({ top = false } = {}) {
  const ns = list()
  const board = s.view === 'board' && !s.only
  const cur = (k) => (!s.only && s.filter === k ? 'aria-current="true"' : '')
  $('#title').textContent = s.only ? name(s.only) : FILTERS.find((f) => f[0] === s.filter)[1]
  $('#nav').innerHTML = FILTERS.map(([k, t]) => `<button data-filter="${k}" ${cur(k)} title="${t}">${icon(ICON[k])}<span>${t}</span><em class="num">${pick(data, k, 'latest').length || ''}</em></button>`).join('')
  $('#tabs').innerHTML = FILTERS.map(([k, t]) => `<button data-filter="${k}" ${cur(k)} aria-label="${t}">${icon(ICON[k])}</button>`).join('')
  $('#view').innerHTML = [['feed', 'Feed'], ['board', 'Board']].map(([k, t]) => `<button class="pill" data-view="${k}" aria-pressed="${(k === 'board') === board}" aria-label="${t}">${icon(k)}${t}</button>`).join('')
  $('#sorts').innerHTML = s.only ? `<button class="pill sm" data-all>${icon('close')}Show everyone</button>` : board ? '' : SORTS.map(([k, t]) => `<button class="pill sm" data-sort="${k}" aria-pressed="${s.sort === k}">${t}</button>`).join('')
  $('#write').hidden = board || !!s.only || s.filter !== 'all'
  $('#feed').hidden = board
  $('#board').hidden = !board
  scroll.classList.toggle('wide', board)
  if (board) drawBoard(ns)
  else {
    let day = ''
    $('#feed').innerHTML = ns.map((n) => {
      const d = s.sort === 'latest' || s.only ? dayName(n.at, data.now) : ''
      const head = d && d !== day ? `<h2 class="day">${d}</h2>` : ''
      day = d
      return head + row(n)
    }).join('') || `<p class="empty">${s.filter === 'saved' ? 'Press S on any note to keep it here.' : 'Nothing here right now.'}</p>`
  }
  if (top) scroll.scrollTop = 0
  folk()
}
const redraw = (n) => $(`#feed [data-id="${n.id}"]`)?.replaceWith(el(row(n)))
function folk() {
  const latest = {}
  data.notes.forEach((n) => n.pubkey !== ME && (latest[n.pubkey] = Math.max(latest[n.pubkey] || 0, n.at)))
  $('#folk').innerHTML = Object.keys(latest).sort((a, b) => latest[b] - latest[a]).map((k) => `<button data-person="${k}" aria-pressed="${page.pk === k}" title="${esc(name(k))}">${av(data, k, 32, { link: false })}<span>${esc(name(k))}</span><em class="num">${ago(latest[k], data.now)}</em></button>`).join('')
}

// ------------------------------------------------------------ globe and side panel
const globe = constellation($('#globe canvas'), data, { onPick: (pk) => person(pk) })
const people = globe.people
const replies = data.notes.reduce((a, n) => a + n.thread.length, 0)
const li = (n) => `<button class="li" data-go="${n.id}">${av(data, n.pubkey, 38, { link: false })}<span><b>${esc(name(n.pubkey))}</b><span class="t">${esc(summary(n, 80))}</span></span><span class="r">${n.replies ? count(n.replies, 'reply', 'replies') : `<span class="num">${ago(n.at, data.now)}</span>`}</span></button>`
const re = (r) => `<div class="re ${r.fresh ? 'fresh' : ''}">${av(data, r.pubkey, 34)}<div><div class="nh">${by(r.pubkey)}${time(r.at)}</div>${r.quote ? `<span class="q">${esc(clip(r.quote, 140))}</span>` : ''}<div class="txt">${rich(r.text)}</div></div></div>`
const circleOf = (pk) => { const c = data.circle(pk); return c.length ? `<h2>Talks with</h2><div class="facerow">${c.slice(0, 12).map((k) => av(data, k, 42)).join('')}</div>` : '' }
const bio = (pk) => {
  const p = data.people[pk]
  const posts = data.postsOf(pk)
  const sum = (k) => compact(posts.reduce((a, n) => a + (n[k] || 0), 0))
  return `<div class="id">${av(data, pk, 84, { link: false })}<h3>${esc(p.name)}</h3>${p.nip05 ? `<span class="ad">${esc(p.nip05)}</span>` : ''}${p.about ? `<p class="txt">${rich(clip(p.about, 260))}</p>` : ''}
    ${posts.length ? `<div class="stats"><div><b>${posts.length}</b>${posts.length === 1 ? 'note' : 'notes'}</div><div><b>${sum('cheers')}</b>likes</div><div><b>${sum('sats')}</b>sats</div></div><button class="pill pri" data-only="${pk}">Read only their notes</button>` : ''}</div>`
}
const recent = (pk) => { const p = data.postsOf(pk); return p.length ? `<h2>Recent notes</h2>${p.slice(0, 5).map(li).join('')}` : '' }
const quietOnes = () => `<h2>Nobody has answered these</h2>${pick(data, 'quiet', 'latest').slice(0, 5).map(li).join('')}`
// The extra card on very wide screens: whoever or whatever the main panel is not already showing.
const MORE = {
  home: quietOnes,
  note: ({ id }) => { const { pubkey: pk } = data.byId.get(id); return pk === ME ? quietOnes() : `${bio(pk)}${circleOf(pk)}${recent(pk)}` },
  person: ({ pk }) => recent(pk) || quietOnes()
}
const PAGES = {
  home: () => ({
    cap: 'Who is talking',
    nums: [[people, 'people'], [replies, 'replies between them']],
    title: 'Busiest conversations',
    body: `${pick(data, 'all', 'busy').slice(0, 4).map(li).join('')}<div class="wide-off">${quietOnes()}</div><div class="wide-on">${pick(data, 'all', 'busy').slice(4, 14).map(li).join('')}</div>`
  }),
  note: ({ id }) => {
    const n = data.byId.get(id)
    const voices = new Set(n.thread.map((r) => r.pubkey)).size
    const full = narrow() || s.view === 'board' || !$(`#feed [data-id="${id}"]`)
    return {
      focus: { pk: n.pubkey, note: id },
      cap: n.pubkey === ME ? 'Your note' : `Around ${clip(name(n.pubkey), 22)}`,
      nums: [[n.replies, n.replies === 1 ? 'reply' : 'replies'], [voices, voices === 1 ? 'person in it' : 'people in it']],
      title: 'Conversation',
      body: `${full ? `<div class="orig"><div class="nh" style="align-items:center">${av(data, n.pubkey, 34)}${by(n.pubkey)}${time(n.at)}</div>${words(n)}${n.imgs.map((i) => sized(i, 420)).join('')}${acts(n, ['like', 'repost', 'zap', 'save'])}</div>` : ''}${n.thread.length ? `<div class="res">${n.thread.map(re).join('')}${n.replies > n.thread.length ? `<p class="beyond">${n.replies - n.thread.length} more on Nostr that this preview didn’t load</p>` : ''}</div>` : `<p style="color:var(--soft)">No replies yet. Yours would be the first.</p>`}`,
      foot: `<form class="say"><span class="q" hidden></span><textarea id="say" rows="1" aria-label="Reply to ${esc(name(n.pubkey))}" placeholder="Reply to ${esc(name(n.pubkey))}">${esc(drafts[id] || '')}</textarea><button class="go" aria-label="Send reply" ${drafts[id] ? '' : 'disabled'}>${icon('send')}</button></form>`
    }
  },
  person: ({ pk }) => {
    const p = data.people[pk]
    const posts = data.postsOf(pk)
    const reps = data.repliesOf(pk)
    const hrs = Array(24).fill(0)
    ;[...posts, ...reps].forEach((x) => hrs[new Date(x.at * 1000).getHours()]++)
    const m = Math.max(...hrs)
    const circle = data.circle(pk)
    return {
      focus: { pk },
      cap: clip(p.name, 26),
      nums: [[circle.length, circle.length === 1 ? 'person they talk with' : 'people they talk with'], [reps.length, reps.length === 1 ? 'reply to others' : 'replies to others']],
      title: 'Profile',
      body: `${bio(pk)}
        ${posts.length + reps.length >= 5 ? `<h2>Usually around at ${String(hrs.indexOf(m)).padStart(2, '0')}:00</h2><div class="hrs" role="img" aria-label="Notes by hour of the day">${hrs.map((x) => `<i class="${x === m ? 'peak' : ''}" style="height:${(x / m) * 100}%"></i>`).join('')}</div>` : ''}
        ${circleOf(pk)}<div class="wide-off">${recent(pk)}</div>
        ${reps.length ? `<h2>Replies to others</h2>${reps.slice(0, 5).map((r) => `<button class="li" data-go="${r.to.id}">${av(data, r.to.pubkey, 38, { link: false })}<span><b>To ${esc(name(r.to.pubkey))}</b><span class="t">${esc(clip(plain(r.text), 80))}</span></span><span class="r num">${ago(r.at, data.now)}</span></button>`).join('')}` : ''}`
    }
  }
}
function panel({ keep = false } = {}) {
  const v = PAGES[page.type](page)
  const y = $('.cs')?.scrollTop
  quote = ''
  globe.focus(v.focus)
  $('#right').classList.toggle('talking', page.type !== 'home')
  $('#cap').textContent = v.cap
  $('#nums').innerHTML = v.nums.map(([n, t]) => `<div><b>${n}</b>${t}</div>`).join('')
  $('.cap button').hidden = page.type === 'home' && !narrow()
  $('#panel').innerHTML = `<div class="ph">${trail.length ? `<button class="ib" data-back aria-label="Back" style="margin-left:-10px">${icon('back')}</button>` : ''}<h2>${v.title}</h2></div><div class="cs">${v.body}</div>${v.foot || ''}`
  $('#more').innerHTML = MORE[page.type](page)
  if (keep) $('.cs').scrollTop = y
  else if (!reduced) $('.cs').animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' })
  folk()
}
function show(next, { push = true } = {}) {
  if (push && page.type !== 'home' && JSON.stringify(page) !== JSON.stringify(next)) trail.push(page)
  page = next
  app.classList.toggle('sheet', next.type !== 'home')
  if (next.type === 'note') s.sel = next.id
  $$('#feed .note').forEach((o) => o.classList.toggle('on', o.dataset.id === s.sel))
  panel()
}
const select = (id) => { trail = []; page = { type: 'home' }; show({ type: 'note', id }) }
const home = () => { trail = []; s.sel = null; show({ type: 'home' }) }
const person = (pk) => pk !== ME && show({ type: 'person', pk })
function jump(id, behavior = smooth) {
  const o = $(`#feed [data-id="${id}"]`)
  if (o) scroll.scrollTo({ top: o.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop - 16, behavior })
}

// ------------------------------------------------------------ actions
const reply = (n) => {
  if (page.type !== 'note' || page.id !== n.id) show({ type: 'note', id: n.id })
  $('#say').focus()
}
const tally = () => $$('#nav em').forEach((e, i) => (e.textContent = pick(data, FILTERS[i][0], 'latest').length || ''))
wire(data, { onPerson: person, onReply: reply, onSave: () => (s.filter === 'saved' ? render() : tally()) })
quoteOnSelect((id, text) => {
  reply(data.byId.get(id))
  quote = text
  Object.assign($('.say .q'), { textContent: clip(text, 140), hidden: false })
})
function send() {
  const v = $('#say').value.trim()
  if (!v) return
  const n = data.byId.get(page.id)
  addReply(data, n, v, quote)
  delete drafts[n.id]
  redraw(n)
  panel({ keep: true })
  n.thread.at(-1).fresh = false
  $('.cs').scrollTo({ top: 1e6, behavior: smooth })
  $('#say').focus()
}
const set = (o, top = true) => { Object.assign(s, o); render({ top }) }
const view = (v) => { set({ view: v, only: null }); if (page.type === 'note') panel({ keep: true }) }
function write() {
  if (s.view === 'board' || s.only || s.filter !== 'all') set({ view: 'feed', only: null, filter: 'all' })
  scroll.scrollTo({ top: 0 })
  $('#new').focus()
}
const find = palette(data, {
  onPerson: person,
  onNote: (n) => { if (s.view === 'feed' && !$(`#feed [data-id="${n.id}"]`)) set({ filter: 'all', only: null }); select(n.id); jump(n.id) },
  commands: () => [
    { label: 'Write a note', key: 'N', icon: 'pen', run: write },
    s.view === 'feed' ? { label: 'Switch to the board', key: 'B', icon: 'board', run: () => view('board') } : { label: 'Switch to the feed', key: 'B', icon: 'feed', run: () => view('feed') },
    ...FILTERS.map(([k, t]) => ({ label: `Go to ${t}`, icon: ICON[k], run: () => set({ filter: k, only: null }) })),
    { label: theme() === 'dark' ? 'Use light mode' : 'Use dark mode', icon: 'sun', run: flipTheme }
  ]
})
document.addEventListener('click', (e) => {
  const on = (q) => e.target.closest(q)
  let b
  if ((b = on('[data-filter]'))) return set({ filter: b.dataset.filter, only: null })
  if ((b = on('[data-sort]'))) return set({ sort: b.dataset.sort })
  if ((b = on('[data-view]'))) return view(b.dataset.view)
  if (on('[data-find]')) return find()
  if (on('[data-all]')) return set({ only: null })
  if (on('#meet')) return person(meet)
  if ((b = on('[data-only]'))) { app.classList.remove('sheet'); return set({ only: b.dataset.only, view: 'feed' }) }
  if (on('[data-close]')) return home()
  if (on('[data-back]')) return show(trail.pop(), { push: false })
  if ((b = on('[data-go]'))) { const id = b.dataset.go; show({ type: 'note', id }); return jump(id) }
  const n = on('#feed .note')
  if (!n || on('a')) return
  if (on('[data-more]')) { open.add(n.dataset.id); return redraw(data.byId.get(n.dataset.id)) }
  if (getSelection().isCollapsed) select(n.dataset.id)
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  if (e.target.id !== 'write') return send()
  const t = $('#new')
  if (!t.value.trim()) return
  newNote(data, t.value.trim())
  t.value = ''
  grow(t)
  $('#write button').disabled = true
  set({ filter: 'all', sort: 'latest' })
  t.blur()
  toast('Posted in this preview only')
})
document.addEventListener('input', (e) => {
  const t = e.target
  if (t.id === 'say') (drafts[page.id] = t.value, grow(t), ($('.go').disabled = !t.value.trim()))
  if (t.id === 'new') (grow(t), ($('#write button').disabled = !t.value.trim()))
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'say' && !e.shiftKey) return (e.preventDefault(), send())
  if (e.key === 'Enter' && e.target.id === 'new' && (e.metaKey || e.ctrlKey)) return $('#write').requestSubmit()
  if (e.key === 'Escape') {
    if (e.target.matches?.('textarea')) return e.target.blur()
    if (page.type !== 'home') return home()
    if (s.only) return set({ only: null })
  }
  if (typing(e)) return
  const step = { j: 1, ArrowDown: 1, k: -1, ArrowUp: -1 }[e.key]
  if (step && s.view === 'feed') {
    e.preventDefault()
    const ids = list().map((x) => x.id)
    const i = ids.indexOf(s.sel)
    const from = i < 0 ? $$('#feed .note').findIndex((o) => o.getBoundingClientRect().bottom > scroll.getBoundingClientRect().top + 60) - (step > 0 ? 1 : -1) : i
    const id = ids[clamp(from + step, 0, ids.length - 1)]
    select(id)
    return jump(id)
  }
  const n = s.sel && data.byId.get(s.sel)
  if (e.key === 'n') return (e.preventDefault(), write())
  if (e.key === 'b') return view(s.view === 'feed' ? 'board' : 'feed')
  if (!n) return
  if (e.key === 'r') (e.preventDefault(), reply(n))
  if (e.key === 'l') act(data, n, 'like')
  if (e.key === 's') (act(data, n, 'save'), s.filter === 'saved' ? render() : tally())
  if (e.key === 'z') zap(n, 21)
})

const fresh = newFaces(data, 6)
const meet = fresh[0]
$('#meet').innerHTML = `New in the replies<span class="pile">${fresh.map((k) => av(data, k, 30, { link: false })).join('')}</span>`
$('.find').innerHTML = `${icon('search')}<span>Search</span><kbd>${/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>`
$('.find').setAttribute('aria-label', 'Search')
$('.cap button').innerHTML = icon('close')
$('#me').innerHTML = av(data, ME, 44)
paintLogo()
render()
panel()
