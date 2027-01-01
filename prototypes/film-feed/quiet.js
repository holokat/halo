import { $, $$, el, esc, num, some, clamp, calm, typing, load, FILTERS, matches, findPeople, addNote, addReply, toggle, say, zap, ago, rich, paras, plain, clip, face, ME } from './core.js'

const data = await load()
const feed = $('#feed')
const input = $('#find input')
const S = { view: 'home', person: null, q: '', open: new Set(), full: new Set(), answering: null, on: null, follows: new Set() }

// The feed opens on the best-loved photograph, then runs from newest to oldest.
const lead = data.notes.filter((n) => n.imgs[0]?.w > n.imgs[0]?.h * 1.25).sort((a, b) => b.cheers - a.cheers)[0]
const listFor = () => {
  if (S.q) return data.notes.filter((n) => matches(n, S.q))
  if (S.person) return data.postsOf(S.person)
  const l = data.notes.filter(FILTERS[S.view])
  if (S.view !== 'home') return l
  const mine = l.filter((n) => n.pubkey === ME)
  return [...mine, lead, ...l.filter((n) => n !== lead && n.pubkey !== ME)]
}

// ------------------------------------------------------------ a note on the page
const strokePath = (id) => {
  const w = (i) => (parseInt(id.slice(-2 - i, -1 - i) || '7', 16) || 7) / 5
  return `M${3 + w(0)} 0 C${5 - w(1)} 28, ${6 + w(2)} 62, ${3 + w(3)} 100`
}
const stroke = (n, draw) => `<svg class="stroke${draw ? ' draw' : ''}" viewBox="0 0 10 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="${strokePath(n.id)}"/></svg>`
const button = (n, k, v, one, many, word, quiet) =>
  `<button data-act="${k}" class="${quiet ? 'q' : ''}" ${k === 'reply' ? `aria-expanded="${S.open.has(n.id)}"` : `aria-pressed="${!!n.mine[k]}"`}>${v ? some(v, one, many) : word}</button>`
// What people did comes first, then what you could do.
const actsHTML = (n) => [
  button(n, 'reply', n.replies, 'reply', 'replies', 'Reply', !n.replies),
  button(n, 'like', n.cheers, 'like', 'likes', 'Like', !n.cheers),
  button(n, 'repost', n.reposts, 'repost', 'reposts', 'Repost', true),
  button(n, 'zap', n.sats, 'sat', 'sats', 'Zap', true),
  button(n, 'save', 0, '', '', n.mine.save ? 'Saved' : 'Save', true)
].sort((a, b) => a.includes('class="q"') - b.includes('class="q"')).join('')
const shotsHTML = (n) => {
  if (!n.imgs.length) return ''
  const wide = n.imgs[0].w > n.imgs[0].h * 1.12
  return `<div class="shots ${n.imgs.length > 1 ? 'many' : wide ? 'wide' : 'tall'}">${n.imgs.map((i, k) => `<button data-look="${k}" style="aspect-ratio:${i.w}/${i.h}" aria-label="See the photo larger"><img src="${i.src}" alt="Photo from ${esc(n.person.name)}" loading="lazy" draggable="false"></button>`).join('')}</div>`
}
const replyHTML = (r, i, open) =>
  `<li data-reply="${r.id}" class="${r.fresh ? 'fresh' : open ? 'come' : ''}" style="--i:${Math.min(i, 14)}">${face(data, r.pubkey)}<div>${r.pubkey === ME ? '<span class="n">You</span>' : `<button class="n" data-person="${r.pubkey}">${esc(r.person?.name || 'Someone')}</button>`}${r.quote ? `<q>${esc(r.quote)}</q>` : ''}<div class="t">${open ? rich(r.text) : esc(clip(plain(r.text), 150))}</div></div></li>`
// The margin holds the reply worth reading first. Opening it lays out the whole conversation beside the note.
const best = (n) => {
  const mine = n.thread.filter((r) => r.pubkey === ME)
  if (mine.length) return mine.slice(-2)
  const others = n.thread.filter((r) => r.pubkey !== n.pubkey && plain(r.text).length > 12)
  return others.sort((a, b) => Math.abs(plain(a.text).length - 70) - Math.abs(plain(b.text).length - 70)).slice(0, 1)
}
function marginHTML(n, still) {
  if (n.partial) return ''
  const open = S.open.has(n.id)
  const list = open ? n.thread : best(n)
  const hidden = open ? n.replies - n.thread.length : 0
  const a = S.answering?.id === n.id && S.answering
  return (list.length ? `<ol>${list.map((r, i) => replyHTML(r, i, open && !still)).join('')}${hidden > 0 ? `<li><span></span><div class="t">${some(hidden, 'more reply is', 'more replies are')} on Nostr, not in this sample.</div></li>` : ''}</ol>` : '') +
    (a ? `<form>${a.quote ? `<q>${esc(a.quote)}</q>` : ''}<textarea rows="1" aria-label="Your reply" placeholder="Write in the margin">${esc(a.text)}</textarea><div><button type="submit" ${a.text.trim() ? '' : 'disabled'}>Reply</button><button type="button" data-cancel>Cancel</button></div></form>` : `<button class="pen" data-pen>${innerWidth <= 820 ? 'Write a reply' : 'Write in the margin'}</button>`)
}
function noteEl(n) {
  const t = plain(n.text)
  const long = t.length > 460
  const all = !long || S.full.has(n.id)
  const e = el(`<article class="note" data-id="${n.id}">
    <div class="main">${face(data, n.pubkey)}
      <div class="who">${n.pubkey === ME ? '<b>You</b>' : `<button data-person="${n.pubkey}">${esc(n.person.name)}</button>`}<time>${ago(n.at, data.now)}</time></div>
      ${t ? `<div class="words ${t.length <= 90 ? 'short' : ''} ${long && all && /^\p{L}/u.test(t) ? 'tall' : ''}">${paras(all ? n.text : clip(n.text.trim(), 300))}${n.mine.like ? stroke(n) : ''}</div>` : ''}
      ${all ? '' : '<button class="more" data-full>Continue reading</button>'}
      ${shotsHTML(n)}
      <div class="acts">${actsHTML(n)}</div>
    </div>
    <aside class="margin${S.open.has(n.id) ? ' open' : ''}" aria-label="Replies">${marginHTML(n)}</aside></article>`)
  dress(e, n)
  return e
}
function markWords(root, words, cls, attr = '') {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const low = words.toLowerCase()
  const hits = []
  while (w.nextNode()) {
    const at = w.currentNode.data.toLowerCase().indexOf(low)
    if (at >= 0) hits.push([w.currentNode, at])
  }
  for (const [node, at] of hits) {
    const r = document.createRange()
    r.setStart(node, at)
    r.setEnd(node, at + words.length)
    const m = document.createElement('mark')
    m.className = cls
    if (attr) m.dataset.for = attr
    r.surroundContents(m)
    if (attr) break
  }
}
function dress(e, n) {
  const words = $('.words', e)
  if (words) {
    n.thread.forEach((r) => r.quote && markWords(words, r.quote, '', r.id))
    if (S.answering?.id === n.id && S.answering.quote) markWords(words, S.answering.quote, 'hot', 'draft')
    if (S.q) markWords(words, S.q, 'hit')
  }
  const ta = $('.margin textarea', e)
  if (!ta) return
  const fit = () => S.answering?.id === n.id && ((S.answering.text = ta.value), (ta.style.height = 'auto'), (ta.style.height = ta.scrollHeight + 'px'), ($('[type=submit]', e).disabled = !ta.value.trim()))
  ta.oninput = fit
  ta.onkeydown = (ev) => {
    if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return
    ev.preventDefault()
    $('.margin form', e).requestSubmit()
  }
  $('.margin form', e).onsubmit = (ev) => {
    ev.preventDefault()
    const { text, quote } = S.answering
    if (!text.trim()) return
    const r = addReply(data, n, text.trim(), quote)
    S.answering = null
    redraw(n)
    r.fresh = false
  }
  requestAnimationFrame(fit)
}
const elOf = (n) => $(`.note[data-id="${n.id}"]`, feed)
function redraw(n) {
  const old = elOf(n)
  if (!old) return
  const had = old.contains(document.activeElement) && document.activeElement.dataset.act
  const next = noteEl(n)
  next.classList.toggle('on', old.classList.contains('on'))
  const x = $('.shots', old)?.scrollLeft
  old.replaceWith(next)
  if (x) $('.shots', next).scrollLeft = x
  if (had) $(`[data-act=${had}]`, next)?.focus({ preventScroll: true })
  return next
}

// ------------------------------------------------------------ pages
function render(at) {
  const list = listFor()
  feed.innerHTML = ''
  if (S.person) {
    const p = data.people[S.person]
    feed.append(el(`<section class="person">${face(data, S.person, false)}<h1>${esc(p.name)}</h1>${p.about ? `<p>${rich(clip(p.about, 300))}</p>` : ''}<div class="acts"><button class="word" data-follow aria-pressed="false">${S.follows.has(S.person) ? 'Following' : 'Follow'}</button><button data-back>Back to the feed</button></div></section>`))
  }
  if (S.q) {
    const people = findPeople(data, S.q).slice(0, 6)
    if (people.length) feed.append(el(`<div class="people">${people.map(([k, p]) => `<button data-person="${k}">${face(data, k, false)}${esc(p.name)}</button>`).join('')}</div>`))
  }
  list.forEach((n) => feed.append(noteEl(n)))
  const said = S.person ? data.repliesOf(S.person) : []
  const end = S.q && !list.length ? 'No notes say that.' : S.view === 'saved' && !S.person && !list.length ? 'Notes you save will wait for you here.' : S.person && !list.length ? 'No notes of their own in this sample.' : 'That’s everything.'
  if (said.length) {
    feed.append(el(`<div class="end">In conversation</div>`))
    said.slice(0, 8).forEach((r) => feed.append(el(`<article class="note" data-reply-to="${r.to.id}"><div class="main">${face(data, S.person, false)}<div class="who"><b>${esc(data.people[S.person].name)}</b><span>to ${esc(r.to.person.name)}</span></div><div class="words">${paras(clip(r.text, 300))}</div><div class="acts"><button data-goto="${r.to.id}">See the conversation</button></div></div></article>`)))
  } else feed.append(el(`<div class="end">${end}</div>`))
  $$('nav [data-view]').forEach((b) => (!S.person && !S.q && b.dataset.view === S.view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')))
  $('#find').classList.toggle('on', !!S.q)
  S.on = null
  const to = at && $(`.note[data-id="${at}"]`, feed)
  scrollTo(0, 0)
  if (to) scrollTo(0, to.offsetTop - innerHeight * 0.25)
  $('header').classList.remove('away')
  light()
}
const turn = (fn) => (document.startViewTransition && !calm ? document.startViewTransition(fn) : fn())
let back = null
function view(v) {
  S.view = v; S.person = null; S.q = input.value = ''; back = null
  turn(() => render())
}
function person(pk, from) {
  if (pk === ME) return
  if (!S.person) back = { view: S.view, q: S.q, at: S.on?.dataset.id }
  const f = from?.closest('.note, .people, .margin li')?.querySelector(`.face[data-person="${pk}"]`)
  if (f) f.style.viewTransitionName = 'portrait'
  S.person = pk
  S.q = input.value = ''
  turn(() => render())
}
function goBack() {
  if (!S.person && !S.q) return
  const b = back
  S.person = null
  S.q = input.value = S.q ? '' : b?.q || ''
  S.view = b?.view || S.view
  back = null
  turn(() => render(b?.at))
}

// ------------------------------------------------------------ the reading light
// The note nearest your eye line is lit. The rest wait.
const dayOf = (at) => {
  const d = new Date(at * 1000), h = d.getHours()
  return `${d.toLocaleDateString('en-GB', { weekday: 'long' })} ${h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : h < 22 ? 'evening' : 'night'}`
}
let said = ''
function when(html) {
  if (html === said) return
  said = html
  const w = $('#when')
  w.classList.add('off')
  setTimeout(() => ((w.innerHTML = said), w.classList.remove('off')), calm ? 0 : 260)
}
const dayLine = () => {
  const n = S.on && data.byId.get(S.on.dataset.id)
  when(n ? esc(dayOf(n.at)) : '')
}
let held = 0
function light(force) {
  if (!force && performance.now() < held) return
  const line = innerHeight * 0.36
  let pick = force
  if (!pick) {
    let far = 1e9
    for (const e of $$('.note', feed)) {
      const r = e.getBoundingClientRect()
      const d = r.top > line ? r.top - line : r.bottom < line ? line - r.bottom : 0
      if (d < far) (far = d), (pick = e)
      if (r.top > innerHeight) break
    }
  }
  if (pick === S.on) return
  S.on?.classList.remove('on')
  S.on = pick
  pick?.classList.add('on')
  dayLine()
}
let lastY = 0
addEventListener('scroll', () => {
  light()
  const y = scrollY
  if (Math.abs(y - lastY) > 6) ($('header').classList.toggle('away', y > lastY && y > 160), (lastY = y))
}, { passive: true })
addEventListener('resize', () => light())
function step(d) {
  const all = $$('.note', feed)
  const i = clamp(all.indexOf(S.on) + d, 0, all.length - 1)
  const e = all[i]
  if (!e) return
  light(e)
  held = performance.now() + 700
  scrollTo({ top: i ? e.getBoundingClientRect().top + scrollY - Math.min(150, innerHeight * 0.18) : 0, behavior: calm ? 'auto' : 'smooth' })
}

// ------------------------------------------------------------ things you can do
function act(n, k) {
  if (k === 'reply') {
    S.open.has(n.id) ? S.open.delete(n.id) : S.open.add(n.id)
    if (!n.thread.length) return answer(n)
    const top = elOf(n).getBoundingClientRect().top
    const e = redraw(n)
    if (!S.open.has(n.id) && top < 0) scrollBy(0, e.getBoundingClientRect().top - 130)
    return
  }
  if (k === 'zap') return zap(n, () => redraw(n))
  const on = toggle(n, k)
  const e = redraw(n)
  if (k === 'like' && on) $('.stroke', e)?.classList.add('draw')
  if (k === 'save') say(on ? 'Saved' : 'Removed from saved')
  if (k === 'repost') say(on ? 'Reposted' : 'Repost removed')
}
function answer(n, quote = '') {
  const was = S.answering
  S.answering = was?.id === n.id ? { ...was, quote: quote || was.quote } : { id: n.id, text: '', quote }
  if (was && was.id !== n.id && data.byId.get(was.id)) redraw(data.byId.get(was.id))
  const e = redraw(n)
  light(e)
  held = performance.now() + 500
  const ta = $('.margin textarea', e)
  ta.focus({ preventScroll: true })
  const r = ta.getBoundingClientRect()
  if (r.bottom > innerHeight - 90 || r.top < 70) scrollBy({ top: r.top - innerHeight * 0.55, behavior: calm ? 'auto' : 'smooth' })
}
let draft = { text: '', pic: null }
function write() {
  $('.write')?.remove()
  const e = el(`<article class="note write on"><div class="main">${face(data, ME)}<div class="who"><b>You</b></div><form><textarea rows="1" aria-label="Your note" placeholder="Write something"></textarea><div class="shots wide" hidden></div><div class="acts"><button type="submit" disabled>Post</button><button type="button" data-pic>Add a photo</button><button type="button" data-shut>Close</button></div><input type="file" accept="image/*" hidden></form></div></article>`)
  const ta = $('textarea', e)
  const fit = () => ((draft.text = ta.value), (ta.style.height = 'auto'), (ta.style.height = ta.scrollHeight + 'px'), ($('[type=submit]', e).disabled = !draft.text.trim() && !draft.pic))
  const pic = () => {
    const s = $('.shots', e)
    s.hidden = !draft.pic
    if (!draft.pic) return
    s.className = 'shots ' + (draft.pic.w > draft.pic.h * 1.12 ? 'wide' : 'tall')
    s.innerHTML = `<button type="button" style="aspect-ratio:${draft.pic.w}/${draft.pic.h}" data-pic aria-label="Change the photo"><img src="${draft.pic.src}" alt=""></button>`
  }
  ta.value = draft.text
  ta.oninput = fit
  ta.onkeydown = (ev) => void (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey) && $('form', e).requestSubmit())
  e.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-pic]')) $('input', e).click()
    if (ev.target.closest('[data-shut]')) e.remove(), light()
  })
  $('input', e).onchange = async (ev) => {
    const f = ev.target.files[0]
    if (!f) return
    const im = new Image()
    im.src = URL.createObjectURL(f)
    await im.decode().catch(() => 0)
    if (!im.naturalWidth) return say('That file isn’t a photo Halo can open')
    draft.pic = { src: im.src, w: im.naturalWidth, h: im.naturalHeight }
    pic()
    fit()
  }
  $('form', e).onsubmit = (ev) => {
    ev.preventDefault()
    if (!draft.text.trim() && !draft.pic) return
    addNote(data, draft.text.trim(), draft.pic ? [draft.pic] : [])
    draft = { text: '', pic: null }
    view('home')
    say('Posted. Only you can see it, this is a prototype')
  }
  if (S.person || S.q) (S.person = null, S.q = input.value = '', render())
  feed.prepend(e)
  scrollTo({ top: 0 })
  light(e)
  pic()
  fit()
  ta.focus({ preventScroll: true })
}

// A photo leaves the page, fills the dark, and goes back where it was.
function look(b) {
  const n = data.byId.get(b.closest('.note').dataset.id)
  let k = +b.dataset.look
  const from = () => $$('.note[data-id] .shots button', feed).find((x) => x === b)?.getBoundingClientRect()
  const box = el(`<div id="look" role="dialog" aria-label="Photo" tabindex="-1"><img src="${n.imgs[k].src}" alt="Photo from ${esc(n.person.name)}"></div>`)
  const im = $('img', box)
  const seat = (r) => Object.assign(im.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' })
  const big = () => {
    const i = n.imgs[k]
    const s = Math.min((innerWidth - 40) / i.w, (innerHeight - 40) / i.h, 2)
    seat({ left: (innerWidth - i.w * s) / 2, top: (innerHeight - i.h * s) / 2, width: i.w * s, height: i.h * s })
  }
  seat(from())
  document.body.append(box)
  b.style.visibility = 'hidden'
  box.offsetWidth
  box.classList.add('in')
  big()
  box.focus()
  const shut = () => {
    removeEventListener('keydown', key, true)
    removeEventListener('resize', big)
    box.classList.remove('in')
    const r = from()
    if (r) seat(r)
    setTimeout(() => (box.remove(), (b.style.visibility = '')), calm ? 0 : 540)
    b.focus({ preventScroll: true })
  }
  const key = (e) => {
    e.stopPropagation()
    if (['Escape', ' ', 'Enter'].includes(e.key)) return e.preventDefault(), shut()
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!d || n.imgs.length < 2) return
    b.style.visibility = ''
    k = (k + d + n.imgs.length) % n.imgs.length
    b = $$('.shots button', elOf(n))[k]
    b.scrollIntoView({ block: 'nearest', inline: 'start' })
    b.style.visibility = 'hidden'
    im.src = n.imgs[k].src
    big()
  }
  box.onclick = shut
  addEventListener('keydown', key, true)
  addEventListener('resize', big)
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('button')
  if (!t) return
  const d = t.dataset
  const n = data.byId.get(t.closest('.note')?.dataset.id)
  if (d.person) return person(d.person, t)
  if (d.view) return view(d.view)
  if (d.act) return act(n, d.act)
  if (d.look) return look(t)
  if ('pen' in d) return answer(n)
  if ('cancel' in d) return (S.answering = null), redraw(n)
  if ('full' in d) return S.full.add(n.id), redraw(n)
  if ('back' in d) return goBack()
  if (d.goto) return (S.person = null), (S.view = 'home'), (back = null), S.open.add(d.goto), turn(() => render(d.goto))
  if ('follow' in d) return S.follows.has(S.person) ? S.follows.delete(S.person) : S.follows.add(S.person), (t.textContent = S.follows.has(S.person) ? 'Following' : 'Follow')
  if (t.id === 'home') return view('home')
  if (t.id === 'writeBtn') return write()
})

// Rest on a name and the left margin tells you who they are.
let peek
document.addEventListener('pointerover', (e) => {
  const b = e.target.closest('[data-person]')
  clearTimeout(peek)
  if (!b || e.pointerType !== 'mouse') return dayLine()
  const p = data.people[b.dataset.person]
  peek = setTimeout(() => when(`<b>${esc(p.name)}</b>${esc(clip(plain(p.about || 'No bio yet.'), 170))}`), 260)
})
// A reply to certain words lights those words.
document.addEventListener('pointerover', (e) => {
  $$('mark.hot[data-for]:not([data-for=draft])').forEach((m) => m.classList.remove('hot'))
  const id = e.target.closest('[data-reply]')?.dataset.reply
  if (id) $(`mark[data-for="${id}"]`)?.classList.add('hot')
})
// Select any words in a note to answer exactly those words.
let chip
const unchip = () => (chip?.remove(), (chip = null))
document.addEventListener('pointerup', (e) => {
  if (e.target.closest('.quoter')) return
  setTimeout(() => {
    unchip()
    const s = getSelection()
    const t = s.toString().replace(/\s+/g, ' ').trim()
    const host = s.anchorNode?.parentElement?.closest('.note[data-id] .words')
    if (t.length < 3 || !host || !host.contains(s.focusNode)) return
    const r = s.getRangeAt(0).getBoundingClientRect()
    chip = el('<button class="quoter">Reply to this</button>')
    chip.style.left = clamp(r.left + r.width / 2, 70, innerWidth - 70) + scrollX + 'px'
    chip.style.top = r.top + scrollY - 10 + 'px'
    chip.onpointerdown = (ev) => ev.preventDefault()
    chip.onclick = () => {
      unchip()
      s.removeAllRanges()
      answer(data.byId.get(host.closest('.note').dataset.id), t)
    }
    document.body.append(chip)
  })
})
document.addEventListener('selectionchange', () => getSelection().isCollapsed && unchip())

let from = null
input.addEventListener('focus', () => S.q || (from = { view: S.view, person: S.person, at: S.on?.dataset.id }))
input.addEventListener('input', () => {
  S.q = input.value.trim()
  if (S.q) back ??= from
  render(S.q ? null : from?.at)
})
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') input.blur()
  if (e.key !== 'Escape') return
  e.stopPropagation()
  input.blur()
  if (S.q) (S.q = input.value = ''), (S.view = from?.view || S.view), (S.person = from?.person || null), (back = null), turn(() => render(from?.at))
})
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (S.answering) { const n = data.byId.get(S.answering.id); S.answering = null; return redraw(n) }
    if ($('.write')) return $('.write').remove(), light()
    const n = S.on && data.byId.get(S.on.dataset.id)
    if (n && S.open.has(n.id)) return act(n, 'reply')
    return goBack()
  }
  if (typing(e)) return
  const n = data.byId.get(S.on?.dataset.id)
  const K = { j: () => step(1), k: () => step(-1), n: write, '/': () => input.focus() }
  if (n) Object.assign(K, { l: () => act(n, 'like'), z: () => act(n, 'zap'), s: () => act(n, 'save'), r: () => answer(n) }, e.target.closest('button') ? {} : { Enter: () => act(n, 'reply') })
  if (K[e.key]) e.preventDefault(), K[e.key]()
})

render()
window.halo = { S, data }
