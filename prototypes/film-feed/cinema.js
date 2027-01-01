import { $, $$, el, esc, num, some, clamp, typing, load, FILTERS, matches, findPeople, addNote, addReply, toggle, say, zap, ago, rich, paras, plain, clip, line, face, ME } from './core.js'
import { makeStage } from './stage.js'

const I = {
  reply: '<path d="M20 11.500a7.500 7.500 0 0 1-11 6.600L4.500 19.500l1.400-4.300A7.500 7.500 0 1 1 20 11.500Z"/>',
  like: '<path d="M12 19.500S4 15 4 9.300A4.200 4.200 0 0 1 12 7.400a4.200 4.200 0 0 1 8 1.900C20 15 12 19.500 12 19.500Z"/>',
  repost: '<path d="M5 11V9.500A2.500 2.500 0 0 1 7.500 7H18m-3-3 3 3-3 3M19 13v1.500a2.500 2.500 0 0 1-2.500 2.500H6m3 3-3-3 3-3"/>',
  zap: '<path d="M13 3.500 5.500 13.500H11l-1 7 7.500-10H12z"/>',
  save: '<path d="M7 4.500h10v15l-5-3.800-5 3.800z"/>'
}
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`
const data = await load()
const stage = makeStage($('#stage')) || { show() {}, preload() {}, mode() {}, glass() {}, foot() {}, pulse() {}, full: false, pane: [0, 0, 0, 0], set box(_) {} }
const S = { view: 'home', person: null, q: '', list: [], i: 0, open: false, photo: 0, over: null, follows: new Set() }
const phone = () => innerWidth <= 900
const now = () => S.list[S.i]

stage.box = (mode, px) => {
  const w = innerWidth, h = innerHeight
  const b = mode === 'whole' ? [24, 24, w - 48, h - 48] : phone() ? [0, 112, w, h * 0.5 - 112] : [w * 0.35, 100, w * 0.365, h - 276]
  return { x: b[0] * px, y: b[1] * px, w: b[2] * px, h: b[3] * px }
}

const listFor = () => {
  if (S.q) return data.notes.filter((n) => matches(n, S.q))
  if (S.person) return [{ id: 'card' + S.person, card: true, pubkey: S.person, person: data.people[S.person], imgs: [], thread: [], text: '' }, ...data.postsOf(S.person)]
  return (S.view === 'saved' ? data.notes : lively).filter(FILTERS[S.view])
}

// The liveliest notes come first, and the feed opens on the best-loved picture that fills the screen.
const lively = []
const rank = () => {
  const list = [...data.notes].sort((a, b) => (b.pubkey === ME) - (a.pubkey === ME) || b.heat - a.heat)
  const lead = data.notes.filter((n) => n.imgs[0]?.w > n.imgs[0]?.h * 1.25).sort((a, b) => b.cheers - a.cheers)[0]
  if (list[0].pubkey !== ME) list.splice(list.indexOf(lead), 1), list.unshift(lead)
  lively.splice(0, lively.length, ...list)
}
rank()

// ------------------------------------------------------------ pictures
const pictureOf = (n) => (n?.imgs.length ? n.imgs[S.photo]?.src : n?.person?.pic)
const sharp = (n) => n && (n.imgs.length || (n.card && n.person.pic))
const modeOf = (n) => (document.body.classList.contains('bare') ? 'whole' : !sharp(n) || (S.open && phone()) ? 'none' : S.open ? 'open' : 'fill')
function light() {
  const behind = S.over && S.over !== 'draftphoto'
  stage.glass(behind || (S.open && phone()) ? 1 : 0)
  stage.foot(document.body.classList.contains('bare') ? 0 : 1)
}
function seat() {
  const n = now()
  const b = $('#photo')
  b.hidden = !sharp(n) || n.card
  $('#card').className = !sharp(n) ? 'alone' : stage.full && !S.open ? '' : 'pane'
  if (b.hidden) return
  const [x, y, w, h] = stage.pane
  Object.assign(b.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' })
}

// ------------------------------------------------------------ the note
const NUMS = { reply: 'replies', like: 'cheers', repost: 'reposts', zap: 'sats' }
const NAMES = { reply: ['Reply', 'reply', 'replies'], like: ['Like', 'like', 'likes'], repost: ['Repost', 'repost', 'reposts'], zap: ['Zap 21 sats', 'sat', 'sats'], save: ['Save'] }
const actsHTML = (n) =>
  Object.keys(NAMES).map((k) => {
    const v = n[NUMS[k]] || 0
    const [name, one, many] = NAMES[k]
    return `<button data-act="${k}" title="${name}" aria-label="${name}${v ? `, ${some(v, one, many)}` : ''}" ${k === 'reply' ? '' : `aria-pressed="${!!n.mine[k]}"`}>${icon(k)}${v ? `<span>${num(v)}</span>` : ''}</button>`
  }).join('') + (n.imgs.length > 1 ? `<button data-next-photo>Photo ${S.photo + 1} of ${n.imgs.length}</button>` : '')

function noteHTML(n) {
  if (n.card) {
    const p = n.person
    const mine = data.postsOf(n.pubkey).length
    return `<article class="note person"><h1>${esc(p.name)}</h1>${p.about ? `<p>${rich(clip(p.about, 260))}</p>` : ''}<div><button class="solid" data-follow aria-pressed="${S.follows.has(n.pubkey)}">${S.follows.has(n.pubkey) ? 'Following' : 'Follow'}</button><span>${some(mine, 'note')} below</span></div></article>`
  }
  const t = plain(n.text)
  const long = t.length > 300
  const cls = S.open && long ? 'full' : t.length <= 95 ? 'l' : t.length <= 190 ? 'm' : 's'
  return `<article class="note${long ? ' long' : ''}">
    <div class="who">${face(data, n.pubkey)}<span>${n.pubkey === ME ? 'You' : `<button class="name" data-person="${n.pubkey}">${esc(n.person.name)}</button>`}</span><time>${ago(n.at, data.now)}</time></div>
    ${t ? `<div class="words ${cls}" ${cls === 'full' ? 'tabindex="0"' : ''}>${paras(long && !S.open ? clip(n.text.trim(), 190) : n.text)}</div>` : ''}
    ${long && !S.open ? '<button class="more" data-open>Read all of it</button>' : ''}
    <div class="acts">${actsHTML(n)}</div></article>`
}
const replyHTML = (r) =>
  `<li class="${r.fresh ? 'fresh' : ''}">${face(data, r.pubkey)}<div><span class="n">${esc(r.person?.name || 'Someone')}</span>${r.quote ? `<q>${esc(r.quote)}</q>` : ''}<span class="t">${rich(r.text)}</span></div></li>`

function drawReplies(still) {
  const n = now()
  const box = $('#replies')
  box.classList.toggle('open', S.open)
  document.body.classList.toggle('opened', S.open)
  if (!still) (box.style.animation = 'none', box.offsetWidth, (box.style.animation = ''))
  if (!n) return (box.innerHTML = '')
  if (n.card) {
    const said = data.repliesOf(n.pubkey).slice(0, 3)
    box.innerHTML = `<ol>${said.map((r) => `<li>${face(data, r.to.pubkey)}<button data-goto="${r.to.id}"><span class="n">To ${esc(r.to.person.name)}</span><span class="t">${esc(plain(r.text))}</span></button></li>`).join('')}</ol>`
    return
  }
  if (S.open) {
    const hidden = n.replies - n.thread.length
    box.innerHTML = `<ol tabindex="0">${n.thread.map(replyHTML).join('')}${hidden > 0 ? `<li><span></span><span class="t">${some(hidden, 'more reply', 'more replies')} on Nostr, not in this sample.</span></li>` : ''}</ol>
      <form class="say-it"><textarea rows="1" aria-label="Your reply" placeholder="${n.thread.length ? 'Reply to' : 'Be the first to answer'} ${esc(n.person.name)}"></textarea><button class="solid" disabled>Reply</button></form>`
    const ta = $('textarea', box)
    ta.oninput = () => ((ta.style.height = 'auto'), (ta.style.height = ta.scrollHeight + 'px'), ($('.solid', box).disabled = !ta.value.trim()))
    ta.onkeydown = (e) => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return
      e.preventDefault()
      $('form', box).requestSubmit()
    }
    $('form', box).onsubmit = (e) => {
      e.preventDefault()
      if (!ta.value.trim()) return
      addReply(data, n, ta.value.trim())
      drawReplies(true)
      acts()
      const ol = $('ol', box)
      ol.scrollTop = 1e6
      $('textarea', box).focus()
      stage.pulse(innerWidth * 0.86, innerHeight * 0.7, 0.6)
    }
    return
  }
  const rank = (r) => (r.text.length > 90) + 2 * (r.pubkey === n.pubkey) + 3 * !/\p{L}{2}/u.test(r.text)
  const pick = [...n.thread].sort((a, b) => rank(a) - rank(b)).slice(0, 3).sort((a, b) => a.at - b.at)
  box.innerHTML = pick.length ? `<ol>${pick.map(replyHTML).join('')}</ol>${n.replies > pick.length ? `<button class="all" data-open>All ${n.replies} replies</button>` : ''}` : ''
}
function drawNote(instant) {
  const card = $('#card')
  const old = $('.note:not(.out)', card)
  $$('.out', card).forEach((x) => x.remove())
  if (old && instant) old.remove()
  else if (old) old.classList.add('out'), (old.inert = true), setTimeout(() => old.remove(), 320)
  const n = now()
  card.append(el(n ? noteHTML(n) : `<article class="note"><div class="words l">${S.view === 'saved' ? 'Notes you save will wait for you here.' : 'Nothing here yet.'}</div></article>`))
  if (instant) $('.note:last-child', card).style.animation = 'none'
}
const acts = (pop) => {
  const n = now()
  const box = $('.note:not(.out) .acts')
  if (!box || !n) return
  const had = document.activeElement?.dataset?.act
  box.innerHTML = actsHTML(n)
  if (pop) $(`[data-act=${pop}]`, box)?.classList.add('pop')
  if (had) $(`[data-act=${had}]`, box)?.focus()
}
const drawStrip = () => {
  $('#strip').innerHTML = S.list.map((n, i) => `<li><button data-i="${i}">${face(data, n.pubkey, false)}<span><span class="n">${esc(n.person.name)}</span><span class="t">${n.card ? 'Profile' : esc(line(n, 70))}</span></span></button></li>`).join('')
}
const markStrip = () => {
  const items = $$('#strip li')
  items.forEach((li, i) => {
    li.classList.toggle('past', i < S.i)
    const b = li.firstElementChild
    i === S.i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')
  })
  $('#strip').style.transform = `translateX(${-(items[0]?.offsetWidth || 0) * S.i}px)`
}

// ------------------------------------------------------------ moving about
async function go(i, { force, instant } = {}) {
  const to = clamp(i, 0, Math.max(0, S.list.length - 1))
  if (to === S.i && !force) {
    if (i > to && S.list.length) say('That’s everything, you’re all caught up')
    return
  }
  const dir = to >= S.i ? 1 : -1
  S.i = to
  S.photo = 0
  S.open = false
  document.body.classList.remove('bare')
  const n = now()
  const shown = stage.show(pictureOf(n), { mode: modeOf(n), to: dir, grey: n?.imgs.length ? 0.3 : 0.86 })
  drawNote(instant)
  drawReplies()
  markStrip()
  light()
  nav()
  await shown
  if (n === now()) seat()
  for (const k of [1, 2, -1]) S.list[S.i + k] && stage.preload(S.list[S.i + k].imgs[0]?.src || S.list[S.i + k].person?.pic)
}
const step = (d) => go(S.i + d)
function show(view, at) {
  close(true)
  S.list = listFor()
  drawStrip()
  $('#strip').style.transition = 'none'
  S.i = 0
  go(Math.max(0, at ? S.list.findIndex((n) => n.id === at) : 0), { force: true })
  $('#strip').offsetWidth
  $('#strip').style.transition = ''
}
let back = null
const view = (v) => ((S.view = v), (S.person = null), (S.q = ''), (back = null), show(v))
const person = (pk) => {
  if (pk === ME) return
  if (S.person !== pk) back ??= { view: S.view, q: S.q, at: now()?.id }
  S.person = pk
  S.q = ''
  show()
}
function goto(id) {
  S.person = null; S.q = ''; S.view = 'home'; back = null
  show('home', id)
}
const nav = () => $$('nav [data-view]').forEach((b) => {
  const on = S.over === 'find' || S.q ? b.dataset.view === 'find' : !S.person && b.dataset.view === S.view
  on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')
})
function open(on, focus) {
  const n = now()
  if (!n || n.card) return
  S.open = on
  drawNote(true)
  drawReplies()
  stage.mode(modeOf(n))
  light()
  seat()
  if (focus) $('#replies textarea')?.focus()
}
function bare(on) {
  document.body.classList.toggle('bare', on)
  $('#photo').setAttribute('aria-label', on ? 'Back to the note' : 'See the whole photo')
  stage.mode(modeOf(now()))
  light()
  if (!on) seat()
}

// ------------------------------------------------------------ write, search, wall
let draft = '', draftPic = null
function over(name) {
  if (document.body.classList.contains('bare')) bare(false)
  if (S.open) open(false)
  $$('.over').forEach((o) => (o.hidden = o.id !== name))
  S.over = name
  document.body.classList.toggle('busy', !!name)
  document.body.classList.toggle('finding', name === 'find')
  light()
  nav()
}
function close(quiet) {
  if (!S.over) return
  const was = S.over
  over(null)
  if (!quiet && (was.startsWith('draft') || (was === 'write' && draftPic))) stage.show(pictureOf(now()), { mode: modeOf(now()), to: -1 }).then(seat)
}
function write() {
  const box = $('#write')
  box.innerHTML = `<form><textarea rows="1" aria-label="Your note" placeholder="What’s happening?"></textarea><div class="row"><button class="solid" disabled>Post</button><button type="button" data-pick>${draftPic ? 'Change photo' : 'Add a photo'}</button><button type="button" data-close>Close</button><input type="file" accept="image/*" hidden></div></form>`
  const ta = $('textarea', box)
  const fit = () => ((draft = ta.value), (ta.style.height = 'auto'), (ta.style.height = ta.scrollHeight + 'px'), ($('.solid', box).disabled = !draft.trim() && !draftPic))
  ta.value = draft
  ta.oninput = fit
  ta.onkeydown = (e) => void (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && $('form', box).requestSubmit())
  $('[data-pick]', box).onclick = () => $('input', box).click()
  $('input', box).onchange = (e) => e.target.files[0] && usePhoto(e.target.files[0])
  $('form', box).onsubmit = (e) => {
    e.preventDefault()
    if (!draft.trim() && !draftPic) return
    addNote(data, draft.trim(), draftPic ? [{ src: draftPic, w: 1, h: 1 }] : [])
    rank()
    draft = ''
    draftPic = null
    view('home')
    say('Posted. Only you can see it, this is a prototype')
  }
  over('write')
  if (draftPic) usePhoto()
  fit()
  ta.focus()
}
function usePhoto(file) {
  if (file) draftPic = URL.createObjectURL(file)
  S.over = 'draftphoto'
  stage.show(draftPic, { mode: 'fill' })
  light()
  $('#write [data-pick]').textContent = 'Change photo'
  $('#write .solid').disabled = false
}
addEventListener('dragover', (e) => e.preventDefault())
addEventListener('drop', (e) => {
  e.preventDefault()
  const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'))
  if (!f) return
  if (!S.over?.startsWith('draft') && S.over !== 'write') write()
  usePhoto(f)
})

function find() {
  const box = $('#find')
  const keep = { view: S.view, person: S.person, at: now()?.id }
  box.innerHTML = `<div class="in"><input type="text" aria-label="Search notes and people" placeholder="Search notes and people" value="${esc(S.q)}" autocomplete="off" spellcheck="false"><div class="found" role="status"></div></div>`
  over('find')
  const input = $('input', box)
  const draw = () => {
    S.q = input.value.trim()
    S.list = listFor()
    S.i = 0
    drawStrip()
    markStrip()
    $$('#strip [aria-current]').forEach((b) => b.removeAttribute('aria-current'))
    const people = S.q ? findPeople(data, S.q).slice(0, 4) : []
    $('.found', box).innerHTML = !S.q ? '' : `<span>${S.list.length ? some(S.list.length, 'note') : 'No notes match'}</span>` + people.map(([k, p]) => `<button class="p" data-person="${k}">${face(data, k, false)}${esc(p.name)}</button>`).join('')
  }
  input.oninput = draw
  input.onkeydown = (e) => {
    if (e.key === 'Enter' && S.q && S.list.length) show()
    if (e.key === 'Escape') {
      e.stopPropagation()
      S.q = ''
      S.view = keep.view
      S.person = keep.person
      show(null, keep.at)
    }
  }
  draw()
  input.focus()
  input.select()
}
function wall() {
  const list = S.list.filter((n) => !n.card)
  $('#wall').innerHTML = `<ol>${list.map((n, i) => `<li style="--i:${Math.min(i, 20)}"><button data-i="${S.list.indexOf(n)}">${n.imgs[0] ? `<img class="ph" src="${n.imgs[0].src}" width="${n.imgs[0].w}" height="${n.imgs[0].h}" alt="">` : ''}<span class="b">${face(data, n.pubkey, false)}<span>${esc(n.person.name)}</span>${plain(n.text) ? `<p>${esc(line(n, n.imgs[0] ? 80 : 190))}</p>` : ''}</span></button></li>`).join('')}</ol>`
  over('wall')
  $('#wall').scrollTop = 0
}
function escape() {
  if (document.body.classList.contains('bare')) return bare(false)
  if (S.over) return close()
  if (S.open) return open(false)
  if (S.person || S.q) {
    const b = back
    S.person = null
    S.q = b?.q || ''
    S.view = b?.view || S.view
    back = null
    show(null, b?.at)
  }
}

// ------------------------------------------------------------ input
function act(k, e) {
  const n = now()
  if (!n || n.card) return
  const r = $(`.note:not(.out) [data-act=${k}]`)?.getBoundingClientRect() || { left: 200, top: 600, width: 0, height: 0 }
  const at = [r.left + 11, r.top + r.height / 2]
  if (k === 'reply') return open(true, true)
  if (k === 'zap') return zap(n, (v) => (acts('zap'), v && stage.pulse(...at, 1.25)))
  const on = toggle(n, k)
  acts(on ? k : '')
  if (k === 'like' && on) stage.pulse(...at, 0.8)
  if (k === 'save') say(on ? 'Saved' : 'Removed from saved')
  if (k === 'repost') say(on ? 'Reposted' : 'Repost removed')
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('button')
  if (!t) return
  const d = t.dataset
  if (d.person) return person(d.person)
  if (d.view) return d.view === 'find' ? find() : view(d.view)
  if (d.act) return act(d.act)
  if (d.goto) return goto(d.goto)
  if ('open' in d) return open(true)
  if ('close' in d) return close()
  if ('nextPhoto' in d) {
    S.photo = (S.photo + 1) % now().imgs.length
    stage.show(pictureOf(now()), { mode: modeOf(now()) }).then(seat)
    return acts()
  }
  if ('follow' in d) {
    const pk = now().pubkey
    S.follows.has(pk) ? S.follows.delete(pk) : S.follows.add(pk)
    return drawNote(true)
  }
  if (d.i) {
    if (S.over === 'find') return show(null, S.list[d.i].id)
    close(true)
    return go(+d.i, { force: true })
  }
  if (t.id === 'home') return view('home')
  if (t.id === 'writeBtn') return S.over === 'write' || S.over === 'draftphoto' ? close() : write()
  if (t.id === 'wallBtn') return S.over === 'wall' ? close() : wall()
  if (t.id === 'photo') return S.open ? open(false) : bare(!document.body.classList.contains('bare'))
})
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return document.activeElement?.blur(), escape()
  if (typing(e) || S.over) return
  const onButton = e.target.closest?.('button') && (e.key === 'Enter' || e.key === ' ')
  if (onButton) return
  const inList = e.target.closest?.('#replies ol, .words.full')
  const K = {
    ArrowDown: () => step(1), ArrowRight: () => step(1), j: () => step(1), ArrowUp: () => step(-1), ArrowLeft: () => step(-1), k: () => step(-1),
    Enter: () => open(!S.open), r: () => act('reply'), l: () => act('like'), z: () => act('zap'), s: () => act('save'),
    ' ': () => sharp(now()) && !now().card && bare(!document.body.classList.contains('bare')), n: write, '/': find, g: wall
  }
  if (inList && e.key.startsWith('Arrow')) return
  if (K[e.key]) e.preventDefault(), K[e.key]()
})
const canScroll = (t, dy) => {
  for (; t && t !== document.body; t = t.parentElement) if (t.scrollHeight > t.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(t).overflowY)) return dy > 0 ? t.scrollTop + t.clientHeight < t.scrollHeight - 1 : t.scrollTop > 0
}
let run = 0, quietAt = 0, lastWheel = 0
addEventListener('wheel', (e) => {
  if (S.over || document.body.classList.contains('bare') || e.ctrlKey) return
  const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX
  if (S.open || canScroll(e.target, d)) return
  const t = performance.now()
  // One push of a wheel or trackpad is one note, however long its glide lasts.
  if (t - lastWheel > 160) run = 0
  lastWheel = t
  if (t < quietAt) return
  run += d
  if (Math.abs(run) > 40) (step(Math.sign(run)), (run = 0), (quietAt = t + 750))
}, { passive: true })
let touch
addEventListener('touchstart', (e) => (touch = [e.touches[0].clientX, e.touches[0].clientY, e.target]), { passive: true })
addEventListener('touchend', (e) => {
  if (!touch || S.over || S.open || document.body.classList.contains('bare')) return
  const dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1]
  const d = Math.abs(dy) > Math.abs(dx) ? dy : dx
  if (Math.abs(d) > 45 && !canScroll(touch[2], -d)) step(d < 0 ? 1 : -1)
}, { passive: true })
addEventListener('resize', () => requestAnimationFrame(() => (seat(), markStrip())))

show('home')
window.halo = { S, stage, data }
