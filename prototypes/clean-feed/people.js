import { $, $$, el, esc, load, icon, av, acts, act, wire, ago, stamp, summary, rich, clip, plain, img, matches, count, toast, quoteOnSelect, addReply, newNote, typing, grow, compareStrip, reduced, hueOf, ME } from './core.js'

compareStrip('people')
const data = await load()
const app = $('#app')
const main = $('main')
const panel = $('#panel')
const at = {} // which of a person's notes their tile is showing
const tint = {}
let sort = 'latest'
let query = ''
let who = null
let target = null // the note a reply will go to
let quote = ''
let trail = []
const drafts = {}
const SORTS = [
  ['latest', 'Latest'],
  ['busy', 'Most replies'],
  ['quiet', 'Quiet voices']
]
const posters = () => [...new Set(data.notes.map((n) => n.pubkey))].filter((k) => k !== ME)
const notesOf = (pk) => data.notes.filter((n) => n.pubkey === pk).sort((a, b) => b.at - a.at)
const attention = (pk) => notesOf(pk).reduce((s, n) => s + n.replies + n.cheers, 0)

// The interface has no colour of its own: each person's photo tints their space.
async function tintOf(pk) {
  if (tint[pk]) return tint[pk]
  const pic = data.people[pk]?.pic
  let out = [hueOf(pk), 0.04]
  if (pic)
    try {
      const i = new Image()
      i.src = pic
      await i.decode()
      const c = new OffscreenCanvas(24, 24).getContext('2d', { willReadFrequently: true })
      c.drawImage(i, 0, 0, 24, 24)
      const d = c.getImageData(0, 0, 24, 24).data
      let x = 0, y = 0, w = 0
      for (let p = 0; p < d.length; p += 4) {
        const [r, g, b] = [d[p] / 255, d[p + 1] / 255, d[p + 2] / 255]
        const mx = Math.max(r, g, b)
        const s = mx - Math.min(r, g, b)
        if (s < 0.05) continue
        // OKLab hue, weighted towards the vivid pixels
        const [l, m, q] = [0.4122 * r + 0.5363 * g + 0.0515 * b, 0.2119 * r + 0.6807 * g + 0.1074 * b, 0.0883 * r + 0.2817 * g + 0.63 * b].map(Math.cbrt)
        const A = 1.978 * l - 2.4286 * m + 0.4506 * q
        const B = 0.0259 * l + 0.7828 * m - 0.8087 * q
        x += A * s; y += B * s; w += s * s
      }
      const strength = w / 576
      out = [Math.round(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360), Math.min(0.06, 0.005 + strength * 1.6)]
    } catch {}
  return (tint[pk] = out)
}
const css = (pk) => `--h:${tint[pk][0]};--c:${tint[pk][1].toFixed(3)}`

function tile(pk) {
  const p = data.people[pk]
  const ns = notesOf(pk)
  const n = ns[at[pk] ?? 0]
  const t = plain(n.text)
  const others = n.thread.filter((r) => r.pubkey !== pk)
  const faces = [...new Set(others.map((r) => r.pubkey).reverse())].slice(0, 3)
  const last = others.at(-1)
  return `<article class="tile ${who === pk ? 'on' : ''}" data-tile="${pk}" style="${css(pk)}">
    <div class="hd">${av(data, pk, 48)}<button class="nm" data-person="${pk}"><b>${esc(p.name)}</b><span class="t">${ago(n.at, data.now)}${ago(n.at, data.now) === 'now' ? '' : ' ago'}</span></button></div>
    ${ns.length > 1 ? `<div class="seg">${ns.map((x, i) => `<button data-seg="${i}" aria-pressed="${x === n}" aria-label="Note ${i + 1} of ${ns.length}"></button>`).join('')}</div>` : ''}
    ${t ? `<div class="words txt ${t.length < 90 ? 'big' : ''}">${t.length > 260 ? esc(clip(t, 240)) : rich(n.text)}</div>` : ''}
    ${n.imgs.length ? `<div class="ph">${img(n.imgs[0])}${n.imgs.length > 1 ? `<span>${n.imgs.length} photos</span>` : ''}</div>` : ''}
    ${last ? `<div class="talk"><span class="pile">${faces.map((k) => av(data, k, 30)).join('')}</span><span class="p">${esc(clip(plain(last.text), 90))}</span></div>` : ''}
    <div class="ft">${acts(n, ['reply', 'like', 'zap', 'save'])}</div></article>`
}
function people() {
  const list = posters().filter((pk) => !query || notesOf(pk).some((n) => matches(n, query)))
  if (query) list.forEach((pk) => { const i = notesOf(pk).findIndex((n) => matches(n, query)); at[pk] = Math.max(0, i) })
  const by = { latest: (a, b) => notesOf(b)[0].at - notesOf(a)[0].at, busy: (a, b) => Math.max(...notesOf(b).map((n) => n.replies)) - Math.max(...notesOf(a).map((n) => n.replies)), quiet: (a, b) => attention(a) - attention(b) }[sort]
  return list.sort(by)
}
function render() {
  const list = people()
  if (sort === 'busy' && !query) list.forEach((pk) => { const ns = notesOf(pk); at[pk] ??= ns.indexOf(ns.reduce((a, b) => (b.replies > a.replies ? b : a))) })
  $('#title').textContent = query ? count(list.length, 'person', 'people') : `${count(posters().length, 'person', 'people')} posted`
  $('#sorts').innerHTML = SORTS.map(([k, t]) => `<button data-sort="${k}" aria-pressed="${k === sort}">${t}</button>`).join('')
  $('.faces').hidden = !!query
  layout(list)
}
let cols = 0
function layout(list = people()) {
  const g = $('#grid')
  const w = main.clientWidth - (innerWidth > 820 ? 56 : 28)
  cols = Math.max(1, Math.floor((w + 16) / 316))
  g.replaceChildren(...Array.from({ length: Math.min(cols, list.length + 1) }, () => document.createElement('div')))
  const c = [...g.children]
  const put = (node) => c.reduce((a, b) => (b.offsetHeight < a.offsetHeight - 4 ? b : a)).append(node)
  if (!query) {
    const mine = data.notes.filter((n) => n.pubkey === ME)
    put(el(`<form class="tile mine" data-mine><div class="hd">${av(data, ME, 48)}<b>${mine.length ? `You posted ${count(mine.length, 'note')}` : 'You'}</b></div>${mine[0] ? `<div class="words txt">${rich(mine[0].text)}</div>` : ''}<textarea id="mine" rows="2" aria-label="Write a note" placeholder="Share something">${esc(drafts.new || '')}</textarea><button ${drafts.new ? '' : 'disabled'}>Post</button></form>`))
  }
  if (!list.length) return g.replaceChildren(el('<p class="none">Nobody matches that search.</p>'))
  list.forEach((pk) => put(el(tile(pk))))
}
const swap = (pk, fade = true) => {
  const old = $(`[data-tile="${pk}"]`)
  if (!old) return
  const t = el(tile(pk))
  if (fade) t.classList.add('fade')
  old.replaceWith(t)
}
function faces() {
  const known = new Set(posters())
  const tally = {}
  data.notes.forEach((n) => n.thread.forEach((r) => !known.has(r.pubkey) && r.pubkey !== ME && (tally[r.pubkey] = (tally[r.pubkey] || 0) + 1)))
  const list = Object.entries(tally).sort((a, b) => b[1] - a[1] || !!data.people[b[0]].pic - !!data.people[a[0]].pic).slice(0, 24)
  $('#faces').innerHTML = list.map(([k]) => `<button class="face" data-person="${k}" title="${esc(data.people[k].name)}">${av(data, k, 60, { link: false })}<span>${esc(data.people[k].name)}</span></button>`).join('')
}

const re = (r) =>
  r.pubkey === ME
    ? `<div class="re me ${r.fresh ? 'fresh' : ''}"><div class="txt">${r.quote ? `<span class="q">${esc(clip(r.quote, 120))}</span>` : ''}${rich(r.text)}</div></div>`
    : `<div class="re">${av(data, r.pubkey, 30)}<div class="txt"><b>${esc(r.person.name)}</b>${rich(r.text)}</div></div>`
const wide = new Set()
function bubble(n) {
  const all = wide.has(n.id) || n.thread.length <= 4
  const shown = all ? n.thread : n.thread.slice(-3)
  return `<div class="day">${stamp(n.at)}</div><div class="bub" data-pick="${n.id}">${n.text.trim() ? `<div class="txt" data-quote="${n.id}">${rich(n.text)}</div>` : ''}${n.imgs.map((i) => img(i)).join('')}${acts(n, ['like', 'zap', 'repost', 'save'])}</div>
  ${n.thread.length ? `<div class="res">${all ? '' : `<button class="more" data-wide="${n.id}">Show ${n.thread.length - 3} earlier replies</button>`}${shown.map(re).join('')}</div>` : ''}`
}
// One place for a person: who they are, what they said, and the box to answer them.
async function open(pk, noteId, { back = false, stay = false } = {}) {
  if (pk === ME) return
  if (who && who !== pk && !back) trail.push(who)
  const prev = who
  who = pk
  await tintOf(pk)
  if (who !== pk) return
  const p = data.people[pk]
  const ns = notesOf(pk)
  const reps = data.repliesOf(pk)
  const circle = data.circle(pk).slice(0, 6)
  const top = $('.scroll', panel)?.scrollTop
  target = ns.find((n) => n.id === noteId) || ns[0] || reps[0]?.to
  panel.innerHTML = `<div class="pin" style="${css(pk)}"><div class="tools">${trail.length ? `<button class="rd" data-trail aria-label="Back to ${esc(data.people[trail.at(-1)].name)}">${icon('back')}</button>` : '<span></span>'}<button class="rd" data-close aria-label="Close">${icon('close')}</button></div>
  <div class="scroll"><div class="who">${av(data, pk, 104, { link: false, cls: 'ringed' })}<h2>${esc(p.name)}</h2>${p.about ? `<p class="txt">${rich(clip(p.about, 200))}</p>` : ''}${p.nip05 ? `<span class="ad">${esc(p.nip05)}</span>` : ''}
  ${circle.length ? `<div class="circle"><span>Talks with</span>${circle.map((k) => av(data, k, 36)).join('')}</div>` : ''}</div>
  ${ns.map(bubble).join('')}
  ${reps.length ? `<div class="day">${ns.length ? 'Replies to others' : 'Joined in here'}</div><div class="res" style="padding-left:0;gap:14px">${reps.map((r) => `<div class="bub" data-pick="${r.to.id}"><span class="q" style="margin:0">${esc(r.to.person.name)}: ${esc(summary(r.to, 90))}</span><div class="txt" data-quote="${r.to.id}">${rich(r.text)}</div></div>`).join('')}</div>` : ''}</div>
  <div class="foot"><div class="to"><span></span></div><span class="q" hidden></span><form class="say"><textarea id="say" rows="1"></textarea><button class="go" aria-label="Send" disabled>${icon('send')}</button></form></div></div>`
  app.classList.add('open')
  pick(target)
  const s = $('.scroll', panel)
  if (stay) s.scrollTop = top
  else if (noteId && noteId !== ns[0]?.id) {
    const b = $(`[data-pick="${noteId}"]`, s)
    if (b) s.scrollTop = b.offsetTop - s.offsetTop - 60
  }
  if (prev !== pk) {
    $$('.tile.on').forEach((t) => t.classList.remove('on'))
    $(`[data-tile="${pk}"]`)?.classList.add('on')
    if (!reduced && !back) $('.scroll', panel).animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' })
  }
}
function pick(n) {
  target = n
  if (!n) return
  quote = ''
  $('.foot>.q', panel).hidden = true
  $$('.bub', panel).forEach((b) => b.classList.toggle('pick', b.dataset.pick === n.id && $$('.bub', panel).length > 1))
  $('.to span', panel).textContent = `Replying to ${n.person.name}: ${summary(n, 70)}`
  const t = $('#say')
  t.placeholder = `Message ${n.person.name}`
  t.setAttribute('aria-label', `Reply to ${n.person.name}`)
  t.value = drafts[n.id] || ''
  $('.go', panel).disabled = !t.value.trim()
}
function close() {
  app.classList.remove('open')
  $(`[data-tile="${who}"] .nm`)?.focus({ preventScroll: true })
  $$('.tile.on').forEach((t) => t.classList.remove('on'))
  who = null
  trail = []
}
function send() {
  const v = $('#say').value.trim()
  if (!v || !target) return
  addReply(data, target, v, quote)
  delete drafts[target.id]
  const n = target
  open(who, n.id, { stay: true }).then(() => {
    $('.re.fresh:last-child', panel)?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' })
    n.thread.forEach((r) => (r.fresh = false))
    $('#say').focus()
  })
  swap(n.pubkey, false)
}
wire(data, {
  onPerson: (pk) => open(pk),
  onReply: (n) => open(n.pubkey, n.id).then(() => $('#say').focus())
})
quoteOnSelect((id, text) => {
  pick(data.byId.get(id))
  quote = text
  const q = $('.foot>.q', panel)
  q.textContent = clip(text, 140)
  q.hidden = false
  $('#say').focus()
})

let tap = 0
let timer
document.addEventListener('click', (e) => {
  const on = (s) => e.target.closest(s)
  let b
  if (e.target.closest('a')) return
  if ((b = on('[data-seg]'))) {
    const pk = b.closest('.tile').dataset.tile
    at[pk] = +b.dataset.seg
    swap(pk)
    return $(`[data-tile="${pk}"] [data-seg="${at[pk]}"]`).focus({ preventScroll: true })
  }
  if ((b = on('[data-sort]'))) {
    sort = b.dataset.sort
    Object.keys(at).forEach((k) => delete at[k])
    render()
    return main.scrollTo({ top: 0 })
  }
  if (on('[data-close]')) return close()
  if (on('[data-trail]')) return open(trail.pop(), null, { back: true })
  if ((b = on('[data-wide]'))) {
    wide.add(b.dataset.wide)
    return open(who, null, { stay: true })
  }
  if ((b = on('.bub')) && getSelection().isCollapsed) return pick(data.byId.get(b.dataset.pick))
  if ((b = on('.tile:not(.mine)'))) {
    const pk = b.dataset.tile
    const n = notesOf(pk)[at[pk] ?? 0]
    // Double-click likes, single click opens.
    if (performance.now() - tap < 280) {
      clearTimeout(timer)
      tap = 0
      const r = b.getBoundingClientRect()
      const h = el(`<span class="heart" style="left:${e.clientX - r.left}px;top:${e.clientY - r.top}px">${icon('like')}</span>`)
      b.append(h)
      setTimeout(() => h.remove(), 800)
      if (!n.mine.like) act(data, n, 'like')
      return
    }
    tap = performance.now()
    timer = setTimeout(() => open(pk, n.id), 240)
  }
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  if (e.target.matches('[data-mine]')) {
    newNote(data, $('#mine').value.trim())
    delete drafts.new
    render()
    return toast('Posted in this preview only')
  }
  send()
})
document.addEventListener('input', (e) => {
  const t = e.target
  if (t.id === 'q') (query = t.value.trim(), Object.keys(at).forEach((k) => delete at[k]), render())
  if (t.id === 'say') (drafts[target.id] = t.value, grow(t), ($('.go', panel).disabled = !t.value.trim()))
  if (t.id === 'mine') (drafts.new = t.value, grow(t), ($('.mine>button').disabled = !t.value.trim()))
})
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'say' && e.key === 'Enter' && !e.shiftKey) return (e.preventDefault(), send())
  if (e.key === 'Escape') {
    if (e.target.id === 'q' && query) return (e.target.value = query = '', render())
    if (who) return close()
  }
  if (typing(e)) return
  if (e.key === '/') (e.preventDefault(), $('#q').focus())
  if (e.key === 'n') (e.preventDefault(), $('#mine')?.focus())
})
let seen = main.clientWidth
new ResizeObserver(() => {
  const w = main.clientWidth - (innerWidth > 820 ? 56 : 28)
  if (Math.max(1, Math.floor((w + 16) / 316)) === cols || main.clientWidth === seen) return
  seen = main.clientWidth
  // Keep the open person in view when the columns reflow.
  layout()
  $('.tile.on')?.scrollIntoView({ block: 'nearest' })
}).observe(main)

await Promise.all(posters().map(tintOf))
faces()
render()
document.fonts.ready.then(() => layout())
