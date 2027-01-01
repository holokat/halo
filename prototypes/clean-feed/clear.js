import { $, $$, el, esc, load, icon, av, acts, act, wire, ago, stamp, summary, rich, clip, plain, img, matches, count, toast, quoteOnSelect, addReply, newNote, typing, grow, compareStrip, reduced, clamp, ease, ME, zap } from './core.js'

compareStrip('clear')
const data = await load()
const app = $('#app')
const pane = $('#pane')
const phone = matchMedia('(max-width:820px)')
const done = new Set()
const drafts = {}
let filter = 'all'
let query = ''
let only = null // one person's notes
let sel = null
let view = 'note'
let hellosOpen = false
let quote = ''

const GROUPS = [
  ['talk', 'Conversations'],
  ['read', 'Longer reads'],
  ['photo', 'Photos'],
  ['short', 'Short notes'],
  ['hello', 'Good mornings and nights']
]
const FILTERS = [
  ['all', 'All', () => true],
  ['talk', 'Conversations', (n) => n.kind === 'talk'],
  ['photo', 'Photos', (n) => n.imgs.length > 0],
  ['lonely', 'Unanswered', (n) => !n.replies],
  ['saved', 'Saved', (n) => n.mine.save]
]
const total = data.notes.length
const mins = (ns) => Math.max(1, Math.round(ns.reduce((s, n) => s + plain(n.text).split(' ').length / 220 + n.imgs.length * 0.08, 0)))

function visible() {
  const f = FILTERS.find((x) => x[0] === filter)[2]
  const looking = query || filter === 'saved'
  return data.notes.filter((n) => f(n) && matches(n, query) && (!only || n.pubkey === only) && (looking || !done.has(n.id)))
}
function ordered() {
  const v = visible()
  return GROUPS.flatMap(([k]) => v.filter((n) => n.kind === k).sort((a, b) => b.heat - a.heat))
}
const reachable = () => ordered().filter((n) => n.kind !== 'hello' || hellosOpen || filter !== 'all' || query || only)

function row(n) {
  return `<div class="wrap" data-id="${n.id}"><div class="under">${icon('done')}${icon('save')}</div>
  <div class="row" role="button" tabindex="0" aria-current="${view === 'note' && n.id === sel}">${av(data, n.pubkey, 40, { link: false })}
  <div class="who"><b>${esc(n.person.name)}</b><span>${ago(n.at, data.now)}</span></div><p>${esc(summary(n, 130))}</p>
  ${n.imgs[0] ? `<img class="th" src="${n.imgs[0].src}" alt="" loading="lazy" draggable="false">` : ''}
  <button class="tick" aria-label="Mark as read" title="Mark as read (E)" tabindex="-1">${icon('done')}</button></div></div>`
}
function list() {
  const left = data.notes.filter((n) => !done.has(n.id) && n.pubkey !== ME)
  $('#left').textContent = query ? count(visible().length, 'match', 'matches') : only ? `${count(visible().length, 'note')} from ${data.people[only].name}` : left.length ? `${left.length} to read, about ${mins(left)} min` : 'All caught up'
  $('#prog').style.width = ((total - left.length) / total) * 100 + '%'
  $('#chips').innerHTML = (only ? `<button data-only aria-pressed="true">${esc(data.people[only].name)} ✕</button>` : '') + FILTERS.map(([k, t]) => `<button data-f="${k}" aria-pressed="${!only && k === filter}">${t}</button>`).join('')
  const v = ordered()
  const html = GROUPS.map(([k, title]) => {
    const g = v.filter((n) => n.kind === k)
    if (!g.length) return ''
    if (k === 'hello' && !hellosOpen && filter === 'all' && !query && !only) {
      const who = [...new Set(g.map((n) => n.pubkey))]
      return `<h2><span>${title}</span><button data-clear="${k}">Mark all read</button></h2><button class="hellos" data-hellos><span class="pile">${who.slice(0, 4).map((p) => av(data, p, 40, { link: false })).join('')}</span><span class="t">${count(g.length, 'hello')} from ${who.map((p) => esc(data.people[p].name)).slice(0, 2).join(' and ')}</span></button>`
    }
    return `<h2><span>${title}</span>${query || filter === 'saved' ? '' : `<button data-clear="${k}">Mark all read</button>`}</h2>${g.map(row).join('')}`
  }).join('')
  $('#list').innerHTML = html || `<p class="none">${query ? 'Nothing matches that search.' : filter === 'saved' ? 'Notes you save will wait here.' : 'Nothing left here.'}</p>`
}

const reply = (n) => (r) =>
  `<div class="rep ${r.fresh ? 'fresh' : ''}">${av(data, r.pubkey, 36)}<div><b>${esc(r.person.name)}</b>${r.pubkey === n.pubkey ? '<span class="own">Author</span>' : ''}<small>${ago(r.at, data.now)}</small><div class="txt">${r.quote ? `<span class="q">${esc(clip(r.quote, 160))}</span>` : ''}${rich(r.text)}</div></div></div>`

function read(id, { open = true, focus = false } = {}) {
  const n = data.byId.get(id)
  if (!n) return finished()
  view = 'note'
  sel = id
  const big = plain(n.text).length < 140
  const order = reachable()
  const i = order.findIndex((x) => x.id === id)
  pane.innerHTML = `<div class="top"><button class="ib back" data-back aria-label="Back to the list">${icon('back')}</button>
    <span class="arrows"><button class="ib" data-step="-1" aria-label="Previous note" title="Previous (K)" ${i <= 0 ? 'disabled' : ''}>${icon('back')}</button><button class="ib" data-step="1" aria-label="Next note" title="Next (J)" ${i < 0 || i === order.length - 1 ? 'disabled' : ''}>${icon('next')}</button></span>
    <span class="sp"></span><button class="ib main" data-done>${icon('done')}${done.has(id) ? 'Mark unread' : 'Done, next'} <kbd>E</kbd></button></div>
  <article class="in"><div class="auth">${av(data, n.pubkey, 48)}<button class="nm" data-person="${n.pubkey}"><b>${esc(n.person.name)}</b><span>${stamp(n.at)}</span></button></div>
    ${n.text.trim() ? `<div class="txt body ${big ? 'big' : ''}" data-quote="${id}">${rich(n.text)}</div>` : ''}
    ${n.imgs.length ? `<div class="pics ${n.imgs.length > 1 ? 'many' : ''}">${n.imgs.map((x) => img(x)).join('')}</div>` : ''}
    ${acts(n)}
    <div class="replies">${n.thread.length ? n.thread.map(reply(n)).join('') : `<p class="none" style="padding:14px 0">Nobody has replied yet. You could be the first.</p>`}</div>
  </article>
  <div class="box"><form><span class="q" hidden></span><textarea rows="1" id="reply" aria-label="Reply to ${esc(n.person.name)}" placeholder="Reply to ${esc(n.person.name)}"></textarea><button class="go" aria-label="Send reply" disabled>${icon('send')}</button></form></div>`
  pane.scrollTop = 0
  const t = $('#reply')
  t.value = drafts[id] || ''
  $('.go', pane).disabled = !t.value.trim()
  quote = ''
  mark()
  if (open) app.classList.add('open')
  if (focus) t.focus()
  if (!reduced && open) $('.in', pane).animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: ease })
}
function mark() {
  $$('.wrap', $('#list')).forEach((w) => $('.row', w).setAttribute('aria-current', view === 'note' && w.dataset.id === sel))
  if (!phone.matches) $(`.wrap[data-id="${sel}"]`)?.scrollIntoView({ block: 'nearest' })
}
function finished() {
  view = 'end'
  sel = null
  const liked = data.notes.filter((n) => n.mine.like).length
  const saved = data.notes.filter((n) => n.mine.save).length
  pane.innerHTML = `<div class="top"><button class="ib back" data-back aria-label="Back to the list">${icon('back')}</button></div><div class="in fin"><div class="halo"></div><h2>You’re all caught up</h2><p>${liked || saved ? `You liked ${count(liked, 'note')} and saved ${count(saved, 'note')}. ` : ''}New notes will collect here while you’re away.</p><div class="btns">${saved ? '<button class="ib" data-f="saved">Read what you saved</button>' : ''}<button class="ib" data-write>${icon('pen')}Write a note</button><button class="ib" data-again>Read it all again</button></div></div>`
  list()
}

// Finishing a note: its row folds away and the next one opens.
async function finish(id, { next = true } = {}) {
  if (done.has(id)) {
    done.delete(id)
    list()
    return read(id)
  }
  const order = reachable()
  const i = order.findIndex((n) => n.id === id)
  const after = order[i + 1] || order[i - 1]
  const w = $(`.wrap[data-id="${id}"]`)
  done.add(id)
  if (w && !reduced) await w.animate([{ height: w.offsetHeight + 'px', opacity: 1 }, { height: 0, opacity: 0 }], { duration: 190, easing: 'ease-out' }).finished
  list()
  if (next && (sel === id || !sel)) after ? read(after.id, { open: !phone.matches || app.classList.contains('open') }) : data.notes.every((n) => done.has(n.id) || n.pubkey === ME) ? finished() : skipToRest()
  toast('Marked as read', () => {
    done.delete(id)
    list()
    read(id, { open: !phone.matches })
  })
}
function skipToRest() {
  filter = 'all'
  only = null
  query = $('#q').value = ''
  hellosOpen = !ordered().some((n) => n.kind !== 'hello')
  list()
  const n = reachable()[0]
  n ? read(n.id, { open: !phone.matches || app.classList.contains('open') }) : finished()
}
function finishMany(ns, msg) {
  const ids = ns.filter((n) => !done.has(n.id)).map((n) => n.id)
  ids.forEach((i) => done.add(i))
  list()
  if (ids.includes(sel) || view !== 'note') skipToRest()
  toast(msg, () => {
    ids.forEach((i) => done.delete(i))
    list()
    read(sel || ids[0], { open: !phone.matches })
  })
}
function step(d) {
  const o = reachable()
  if (!o.length) return
  const i = o.findIndex((n) => n.id === sel)
  const n = o[clamp(i + d, 0, o.length - 1)]
  if (n && n.id !== sel) read(n.id)
}

function profile(pk) {
  if (pk === ME) return
  const p = data.people[pk]
  const posts = data.postsOf(pk)
  const reps = data.repliesOf(pk)
  const mine = data.notes.filter((n) => n.pubkey === pk && !done.has(n.id))
  const circle = data.circle(pk).slice(0, 7)
  view = 'person'
  pane.innerHTML = `<div class="top"><button class="ib" data-return aria-label="Back">${icon('back')}</button></div><div class="in prof">${av(data, pk, 112, { link: false, cls: 'ringed' })}
    <h2>${esc(p.name)}</h2>${p.about ? `<p class="about txt">${rich(clip(p.about, 320))}</p>` : ''}
    <div class="facts">${p.nip05 ? `<span class="txt">${esc(p.nip05)}</span>` : ''}<span><b>${posts.length}</b> recent ${posts.length === 1 ? 'note' : 'notes'}</span><span><b>${reps.length}</b> ${reps.length === 1 ? 'reply' : 'replies'} to people here</span></div>
    <div class="btns">${mine.length > 1 ? `<button class="ib" data-just="${pk}">Read only their notes</button>` : ''}${mine.length ? `<button class="ib" data-skip="${pk}">Skip ${mine.length === 1 ? 'their note' : `all ${mine.length}`} today</button>` : ''}</div>
    ${circle.length ? `<h3>Talks with</h3><div class="btns">${circle.map((k) => av(data, k, 44)).join('')}</div>` : ''}
    ${posts.length ? `<div><h3 style="margin-bottom:12px">Recent notes</h3><div class="plist">${posts.slice(0, 12).map((n) => `<button data-open="${n.id}"><span class="txt">${esc(summary(n, 150))}</span><span>${ago(n.at, data.now)}</span></button>`).join('')}</div></div>` : ''}
    ${reps.length ? `<div><h3 style="margin-bottom:12px">Recent replies</h3><div class="plist">${reps.slice(0, 8).map((r) => `<button data-open="${r.to.id}"><span class="txt">${esc(clip(plain(r.text), 150))}</span><span>to ${esc(clip(r.to.person.name, 16))}</span></button>`).join('')}</div></div>` : ''}</div>`
  pane.scrollTop = 0
  mark()
  app.classList.add('open')
}
function write() {
  view = 'write'
  pane.innerHTML = `<div class="top"><button class="ib" data-return aria-label="Close and keep draft">${icon('back')}</button><span class="sp"></span><button class="ib main" data-post disabled>Post</button></div><div class="in write"><textarea id="draft" aria-label="Your note" placeholder="What’s worth sharing?"></textarea></div>`
  const t = $('#draft')
  const fit = () => {
    drafts.new = t.value
    t.classList.toggle('long', t.value.length > 160)
    t.style.height = 'auto'
    t.style.height = t.scrollHeight + 'px'
    $('[data-post]').disabled = !t.value.trim()
  }
  t.value = drafts.new || ''
  t.oninput = fit
  app.classList.add('open')
  mark()
  fit()
  t.focus()
}
const home = () => {
  if (phone.matches) app.classList.remove('open')
  const n = data.byId.get(sel) || reachable()[0]
  n ? read(n.id, { open: !phone.matches }) : finished()
}
function send() {
  const t = $('#reply')
  if (!t?.value.trim()) return
  const n = data.byId.get(sel)
  addReply(data, n, t.value.trim(), quote)
  delete drafts[sel]
  read(sel, { open: false })
  $('.rep:last-child', pane)?.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' })
}

wire(data, {
  onPerson: profile,
  onReply: () => $('#reply')?.focus(),
  onSave: () => list()
})
quoteOnSelect((id, text) => {
  quote = text
  const q = $('.box .q')
  q.textContent = clip(text, 160)
  q.hidden = false
  $('#reply').focus()
})

document.addEventListener('click', (e) => {
  const at = (s) => e.target.closest(s)
  let b
  if ((b = at('.tick'))) return finish(b.closest('.wrap').dataset.id)
  if ((b = at('.row'))) return swiped ? (swiped = false) : read(b.parentElement.dataset.id)
  if (at('[data-only]')) return (only = null, list())
  if ((b = at('[data-f]'))) {
    filter = b.dataset.f
    only = null
    list()
    const n = reachable()[0]
    if (n && !phone.matches) read(n.id)
    else if (phone.matches) app.classList.remove('open')
    return
  }
  if ((b = at('[data-clear]'))) return finishMany(visible().filter((n) => n.kind === b.dataset.clear), 'Marked as read')
  if (at('[data-hellos]')) return (hellosOpen = true, list())
  if (at('[data-done]')) return finish(sel)
  if ((b = at('[data-step]'))) return step(+b.dataset.step)
  if (at('[data-back]')) return app.classList.remove('open')
  if (at('[data-return]')) return home()
  if ((b = at('[data-open]'))) return read(b.dataset.open)
  if ((b = at('[data-just]'))) {
    only = b.dataset.just
    filter = 'all'
    list()
    return read(reachable()[0].id)
  }
  if ((b = at('[data-skip]'))) return finishMany(data.notes.filter((n) => n.pubkey === b.dataset.skip), `Skipped ${data.people[b.dataset.skip].name} for today`)
  if (at('#new,[data-write]')) return write()
  if (at('[data-post]')) {
    const n = newNote(data, $('#draft').value.trim())
    delete drafts.new
    list()
    read(n.id)
    return toast('Posted in this preview only')
  }
  if (at('[data-again]')) return (done.clear(), skipToRest())
})
document.addEventListener('submit', (e) => (e.preventDefault(), send()))
document.addEventListener('input', (e) => {
  if (e.target.id === 'reply') {
    drafts[sel] = e.target.value
    grow(e.target)
    $('.go', pane).disabled = !e.target.value.trim()
  }
  if (e.target.id === 'q') {
    query = e.target.value.trim()
    list()
  }
})
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'reply' && e.key === 'Enter' && !e.shiftKey) return (e.preventDefault(), send())
  if (e.target.id === 'q' && e.key === 'Enter') {
    const n = reachable()[0]
    if (n) read(n.id)
    return
  }
  if (e.key === 'Escape') {
    if (e.target.id === 'q') (e.target.value = query = '', list())
    if (typing(e)) return e.target.blur()
    if (view !== 'note' || phone.matches) return home()
  }
  if (typing(e)) return
  if (e.target.matches('.row') && (e.key === 'Enter' || e.key === ' ')) return (e.preventDefault(), read(e.target.parentElement.dataset.id))
  const n = data.byId.get(sel)
  const k = { j: () => step(1), ArrowDown: () => step(1), k: () => step(-1), ArrowUp: () => step(-1), e: () => view === 'note' && sel && finish(sel), r: () => $('#reply')?.focus(), l: () => n && act(data, n, 'like'), s: () => n && (act(data, n, 'save'), list()), z: () => n && zap(n, 21), n: write, '/': () => $('#q').focus() }[e.key]
  if (k) (e.preventDefault(), k())
})

// Phone: swipe right to finish, left to save.
let swiped = false
$('#list').addEventListener('pointerdown', (e) => {
  const r = e.target.closest('.row')
  if (!r || e.pointerType === 'mouse' || e.target.closest('.tick')) return
  const x0 = e.clientX
  const y0 = e.clientY
  const u = r.previousElementSibling
  const id = r.parentElement.dataset.id
  let dx = 0
  const move = (ev) => {
    dx = ev.clientX - x0
    if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(ev.clientY - y0)) return
    swiped = true
    u.className = 'under on ' + (dx < 0 ? 'left' : '')
    r.style.transform = `translateX(${dx}px)`
  }
  const end = async (ev) => {
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', end)
    removeEventListener('pointercancel', end)
    if (!swiped) return
    const go = ev.type === 'pointerup' && Math.abs(dx) > 90
    const to = go && dx > 0 ? innerWidth : 0
    r.style.transform = `translateX(${to}px)`
    if (!reduced) await r.animate([{ transform: `translateX(${dx}px)` }, { transform: `translateX(${to}px)` }], { duration: 180, easing: ease }).finished
    u.className = 'under'
    setTimeout(() => (swiped = false), 60)
    if (go && dx > 0) finish(id)
    if (go && dx < 0) (act(data, data.byId.get(id), 'save'), list())
  }
  addEventListener('pointermove', move)
  addEventListener('pointerup', end)
  addEventListener('pointercancel', end)
})

$('#new').innerHTML = icon('pen')
list()
read(reachable()[0].id, { open: !phone.matches })
