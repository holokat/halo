import { $, $$, el, esc, load, icon, av, acts, act, zap, wire, plain, clip, clamp, toast, quoteOnSelect, addReply, newNote, typing, grow, compareStrip, reduced, FILTERS, SORTS, pick, palette, flipTheme, theme, ME } from './kit.js'
import { ICON, toneOf, by, time, nav, facts, about, lead } from './bits.js'
import { paintLogo } from './logos.js'

compareStrip('radio')
const data = await load()
const sheet = $('#sheet')
const synth = window.speechSynthesis
const s = { filter: 'all', sort: 'latest', only: null, i: 0, on: false, voice: true, replies: true, speed: 1, mic: null }
let list = []
let lines = [] // the sentences of the current note: { pk, turn, words, hold, spans }
let at = [0, 0] // sentence, word
let trail = []
const drafts = {}
const name = (pk) => (pk === ME ? 'You' : data.people[pk].name)

// ------------------------------------------------------------ the script
const said = (w) => w.replace(/^@?(nostr:)?n(pub|profile|event|ote)1\S+/, 'someone').replace(/^#/, '').replace(/([\w-]+\.[a-z]{2,})\/\S*/gi, '$1').replace(/[\p{Extended_Pictographic}\u200d\ufe0f*_~`|<>]/gu, '').trim()
const seconds = (words) => words.reduce((a, w) => a + 0.13 + Math.min(14, w.length) * 0.043 + (/[.!?…:]$/.test(w) ? 0.3 : /,$/.test(w) ? 0.14 : 0), 0)
const parts = (text) => text.split('\n').map(plain).filter(Boolean).map((l) => (l.match(/[^.!?…]+(?:[.!?…]+(?=\s|$)|$|[.!?…]+)/g) || [l]).reduce((a, x) => (a.length && !/^\s/.test(x) ? (a[a.length - 1] += x) : a.push(x), a), []).map((x) => x.trim().split(/\s+/).map((w) => w.replace(/^(@?(?:nostr:)?n(?:pub|profile|event|ote)1\w{6})\w+/, '$1…'))))
const turnsOf = (n) => [{ pk: n.pubkey, at: n.at, text: n.text, imgs: n.imgs }, ...(s.replies ? n.thread.map((r) => ({ pk: r.pubkey, at: r.at, text: r.text })) : [])]
const long = new Map()
const lengthOf = (n) => {
  const k = `${n.id}${s.replies}${n.thread.length}`
  if (!long.has(k)) long.set(k, turnsOf(n).reduce((a, t) => a + parts(t.text).flat(2).length * 0.36 + (t.imgs?.length ? 2.500 : 0) + 0.5, 0))
  return long.get(k)
}
const show = (w) => esc(w.length > 40 ? w.slice(0, 38) + '…' : w)
function compose() {
  const n = list[s.i]
  lines = []
  if (!n) {
    sheet.innerHTML = `<p class="empty">${s.filter === 'saved' ? 'Press S on any note to keep it here.' : 'Nothing here right now.'}</p>`
    return
  }
  const size = plain(n.text).length
  sheet.innerHTML = turnsOf(n).map((t, k) => {
    const body = parts(t.text).map((line) => `<div class="ln">${line.map((words) => { lines.push({ pk: t.pk, turn: k, words }); return `<span class="s" data-s="${lines.length - 1}">${words.map((w) => `<span class="w">${show(w)}</span>`).join(' ')}</span>` }).join(' ')}</div>`).join('')
    if (t.imgs?.length) lines.push({ pk: t.pk, turn: k, words: [], hold: 2.500 })
    const pics = t.imgs?.length ? `<div class="shots" data-s="${lines.length - 1}">${t.imgs.map((i) => `<img src="${i.src}" width="${i.w}" height="${i.h}" alt="Photo attached to this note">`).join('')}</div>` : ''
    return `<article class="turn ${k ? '' : 'head'}" data-turn="${k}" ${k ? '' : `style="--z:${size < 70 ? 'clamp(40px,4.400vw,82px)' : size < 260 ? 'clamp(30px,2.900vw,54px)' : 'clamp(24px,2vw,37px)'}" data-quote="${n.id}"`}><div class="nh">${k ? av(data, t.pk, 30) : ''}${by(data, t.pk)}${time(data, t.at)}</div>${body}${pics}</article>`
  }).join('') + (s.replies && n.replies > n.thread.length ? `<p class="end">${n.replies - n.thread.length} more on Nostr that this preview didn’t load</p>` : '')
  lines.forEach((l, k) => (l.spans = l.words.length ? $$('.w', $(`.s[data-s="${k}"]`, sheet)) : []))
}

// ------------------------------------------------------------ showing where we are
let hands = 0
sheet.addEventListener('wheel', () => (hands = performance.now()), { passive: true })
sheet.addEventListener('touchmove', () => (hands = performance.now()), { passive: true })
function speaker(pk) {
  const box = $('#speaker')
  if (box.dataset.pk === pk + s.only) return
  box.dataset.pk = pk + s.only
  const bio = pk === ME ? '' : about(data, pk, s.only ? 240 : 90)
  box.innerHTML = `<div class="disc" style="--c:${toneOf(pk)}"><i></i>${av(data, pk, 300)}</div><h1>${pk === ME ? 'You' : `<button data-person="${pk}">${esc(name(pk))}</button>`}</h1>${bio ? `<p class="txt">${bio}</p>` : ''}${s.only === pk ? facts(data, pk) : ''}${s.only ? `<button class="pill" data-back>${icon('back')}Back to ${FILTERS.find((f) => f[0] === s.filter)[1]}</button>` : ''}`
}
function light(jump) {
  const l = lines[at[0]]
  if (!l) return
  const idle = !s.on && !at[0] && !at[1]
  sheet.classList.toggle('idle', idle)
  lines.forEach((x, k) => x.spans.forEach((o, j) => o.classList.toggle('was', k < at[0] || (k === at[0] && (j < at[1] || (j === at[1] && !idle))))))
  $$('.turn', sheet).forEach((o, k) => o.classList.toggle('now', k === l.turn))
  speaker(l.pk)
  const disc = $('.disc')
  if (disc && s.on && l.words.length) {
    disc.style.setProperty('--v', reduced ? 0.4 : clamp(0.25 + (l.words[at[1]] || '').length / 9, 0.3, 1))
    clearTimeout(light.t)
    light.t = setTimeout(() => disc.style.setProperty('--v', 0.08), 150)
  } else disc?.style.setProperty('--v', 0)
  const o = l.spans[at[1]] || $(`.shots[data-s="${at[0]}"]`, sheet)
  if (o && (jump || performance.now() - hands > 3500)) {
    const y = o.getBoundingClientRect().top - sheet.getBoundingClientRect().top + sheet.scrollTop
    const top = idle ? 0 : Math.max(0, y - sheet.clientHeight * (l.words.length ? 0.4 : 0.25))
    if (Math.abs(top - (light.y ?? -99)) > 6 || jump) sheet.scrollTo({ top, behavior: reduced || jump === 'now' ? 'instant' : 'smooth' })
    light.y = top
  }
  progress()
}
function progress() {
  const all = lines.reduce((a, l) => a + l.words.length + (l.hold ? 6 : 0), 0) || 1
  let done = at[1]
  for (let k = 0; k < at[0]; k++) done += lines[k].words.length + (lines[k].hold ? 6 : 0)
  $$('.track button').forEach((b, k) => b.style.setProperty('--p', k < s.i ? 1 : k > s.i ? 0 : done / all))
  const left = list.slice(s.i + 1).reduce((a, n) => a + lengthOf(n), 0) + (list[s.i] ? lengthOf(list[s.i]) * (1 - done / all) : 0)
  const t = $('#left')
  if (t) t.textContent = `${Math.max(1, Math.round(left / s.speed / 60))} min left`
}
function controls() {
  const p = $('#player')
  const n = list[s.i]
  if (s.mic) {
    const key = s.mic === 'new' ? 'new' : s.mic.id
    p.innerHTML = `<form class="mic">${av(data, ME, 52)}<textarea rows="1" aria-label="${s.mic === 'new' ? 'Write a note' : 'Your reply'}" placeholder="${s.mic === 'new' ? 'What’s on your mind?' : `Say something to ${esc(name(s.mic.pubkey))}`}">${esc(drafts[key] || '')}</textarea><button type="button" class="x" data-hush aria-label="Cancel">${icon('close')}</button><button class="pill pri" ${drafts[key]?.trim() ? '' : 'disabled'}>${s.mic === 'new' ? 'Post' : 'Reply'}</button></form>`
    return grow($('textarea', p))
  }
  const T = Math.max(...list.map(lengthOf), 1)
  p.innerHTML = `<div class="track">${list.map((x, k) => `<button data-go="${k}" style="flex-grow:${(0.12 + lengthOf(x) / T).toFixed(3)}" aria-label="${esc(name(x.pubkey))}: ${esc(clip(lead(x), 50))}" title="${esc(name(x.pubkey))}"></button>`).join('')}</div>${n ? acts(n, ['like', 'repost', 'zap', 'save']) : '<span></span>'}<div class="keys"><button data-step="-1" aria-label="Previous note">${icon('again')}</button><button class="big" data-play aria-label="${s.on ? 'Pause' : 'Play'}">${icon(s.on ? 'pause' : 'play')}</button><button data-step="1" aria-label="Next note">${icon('ahead')}</button></div><div class="opts"><span class="opt words" style="pointer-events:none"><span id="left"></span></span><button class="opt" data-speed aria-label="Reading speed">${s.speed}×</button><button class="opt words" data-replies aria-pressed="${s.replies}" aria-label="Read replies too" title="${s.replies ? 'Reading replies too' : 'Notes only'}">${icon(s.replies ? 'reply' : 'quiet')}</button><button class="opt" data-voice aria-pressed="${s.voice}" aria-label="Voice" title="${s.voice ? 'Voice on' : 'Voice off, words only'}">${icon(s.voice ? 'voice' : 'hush')}</button><button class="opt pri" data-join>${icon('pen')}Join in</button></div>`
  progress()
}
const queue = () => ($('#queue').innerHTML = s.only && data.circle(s.only).length ? `<h2>Talks with</h2>${data.circle(s.only).slice(0, 12).map((k) => `<button class="up" data-person="${k}">${av(data, k, 44, { link: false })}<div><b>${esc(name(k))}</b><span>${esc(plain(data.people[k].about || '')) || 'On Nostr'}</span></div></button>`).join('')}` : list.length > s.i + 1 ? `<h2>Up next</h2>${list.slice(s.i + 1, s.i + 13).map((n, k) => `<button class="up" data-go="${s.i + 1 + k}">${av(data, n.pubkey, 44, { link: false })}<div><b>${esc(name(n.pubkey))}</b><span>${esc(lead(n))}</span></div>${n.replies ? `<span>${n.replies === 1 ? '1 reply' : n.replies + ' replies'}</span>` : ''}</button>`).join('')}` : '')

// ------------------------------------------------------------ the voices
const ODD = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|deranged|hysterical|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i
const voices = () => {
  const en = (synth?.getVoices() || []).filter((v) => /^en/i.test(v.lang) && !ODD.test(v.name))
  const here = en.filter((v) => v.localService)
  return here.length ? here : en
}
synth?.getVoices()
const voiceOf = (pk) => { const v = voices(); return v[parseInt(pk.slice(0, 7), 16) % v.length] }
let run = 0 // each new stretch of speech gets a number; anything from an older one is ignored
let clock
let mute = false // set when the browser has voices but none of them ever starts
function silence() {
  run++
  clearTimeout(clock)
  synth?.cancel()
}
function speak() {
  silence()
  const me = run
  const l = lines[at[0]]
  if (!s.on) return
  if (!l) return next()
  const from = at[1]
  const after = () => {
    if (me !== run) return
    if (at[0] + 1 >= lines.length) return void (clock = setTimeout(() => me === run && next(), 700 / s.speed))
    const swap = lines[at[0] + 1].turn !== l.turn
    at = [at[0] + 1, 0]
    clock = setTimeout(() => me === run && speak(), swap ? 420 / s.speed : 60)
  }
  light()
  if (l.hold) return void (clock = setTimeout(after, (l.hold * 1000) / s.speed))
  const words = l.words.slice(from).map(said)
  // The clock paces the words when there is no voice.
  const pace = (j) => {
    if (me !== run) return
    if (j >= words.length) return after()
    at[1] = from + j
    light()
    clock = setTimeout(() => pace(j + 1), (seconds([l.words[from + j]]) * 1000) / s.speed)
  }
  const v = s.voice && !mute && voiceOf(l.pk)
  if (!v || !words.join('').match(/[\p{L}\d]/u)) return pace(0)
  const starts = []
  let text = ''
  words.forEach((w) => (starts.push(text.length), (text += w + ' ')))
  const u = new SpeechSynthesisUtterance(text)
  u.voice = v
  u.lang = v.lang
  u.rate = s.speed * 1.05
  u.pitch = 0.85 + (parseInt(l.pk.slice(8, 10), 16) / 255) * 0.35
  u.onstart = () => me === run && clearTimeout(clock)
  u.onboundary = (e) => {
    if (me !== run || (e.name && e.name !== 'word')) return
    let j = starts.length - 1
    while (j && starts[j] > e.charIndex) j--
    at[1] = from + j
    light()
  }
  u.onend = () => { if (me === run) (at[1] = l.words.length - 1, light(), after()) }
  u.onerror = () => { if (me === run) (clearTimeout(clock), pace(0)) }
  speak.keep = u // some browsers drop an utterance nobody holds
  synth.speak(u)
  clock = setTimeout(() => { if (me === run) (run++, (mute = true), synth.cancel(), speak()) }, 2500)
}
function play(on = !s.on) {
  if (on && !list.length) return
  if (on && at[0] >= lines.length) at = [0, 0]
  s.on = on
  if (!on) (silence(), light())
  controls()
  if (on) (hands = 0, speak())
}
function go(i, keep = s.on) {
  silence()
  s.i = clamp(i, 0, Math.max(0, list.length - 1))
  s.on = keep
  s.mic = null
  at = [0, 0]
  light.y = null
  compose()
  sheet.scrollTop = 0
  if (!list.length) $('#speaker').innerHTML = '', ($('#speaker').dataset.pk = '')
  if (s.only) speaker(s.only)
  controls()
  queue()
  light('now')
  if (s.on) speak()
}
const next = () => (s.i + 1 < list.length ? go(s.i + 1) : (play(false), toast('That’s everything. You’re caught up.')))
function tune(o = {}, i = 0, keep = s.on) {
  Object.assign(s, o)
  const only = s.only
  if (only) { const p = data.postsOf(only); list = p.length ? p : [...new Set(data.repliesOf(only).map((r) => r.to))] } else list = pick(data, s.filter, s.sort)
  $('#nav').innerHTML = nav(only ? '' : s.filter)
  go(i, keep)
}
const person = (pk) => { if (pk === ME || s.only === pk) return; trail.push({ only: s.only, filter: s.filter, sort: s.sort, i: s.i }); tune({ only: pk }) }
const back = () => { const { i, ...was } = trail.pop() || { only: null, i: 0 }; tune(was, i) }
const station = (k) => { trail = []; tune({ filter: k, only: null }) }
const see = (n) => { let i = list.indexOf(n); if (i < 0) { trail = []; tune({ filter: 'all', only: data.notes.includes(n) ? null : n.pubkey }, 0, s.on); i = list.indexOf(n) } go(Math.max(0, i)) }

// ------------------------------------------------------------ joining in
let quote = ''
function mic(what, q = '') {
  if (!what) return
  s.was = s.mic ? s.was : s.on
  quote = q
  play(false)
  s.mic = what
  controls()
  draft()
  const t = $('#player textarea')
  t.focus()
  t.setSelectionRange(t.value.length, t.value.length)
}
function draft() {
  $('.draft', sheet)?.remove()
  if (!s.mic || s.mic === 'new') return
  const v = drafts[s.mic.id] || ''
  if (!v.trim()) return
  const o = el(`<article class="turn now draft"><div class="nh">${av(data, ME, 30)}<b>You</b></div><div class="ln">${esc(v).replace(/\n/g, '<br>')}</div></article>`)
  const last = $$('.turn', sheet).at(-1)
  last.after(o)
  sheet.scrollTo({ top: o.offsetTop - sheet.clientHeight * 0.5, behavior: reduced ? 'instant' : 'smooth' })
}
function hush() {
  const was = s.was
  s.mic = null
  $('.draft', sheet)?.remove()
  controls()
  if (was) play(true)
}
function send() {
  const t = $('#player textarea')
  const v = t.value.trim()
  if (!v) return
  const n = s.mic
  s.mic = null
  if (n === 'new') {
    delete drafts.new
    newNote(data, v)
    trail = []
    tune({ filter: 'all', only: null, sort: 'latest' }, 0, false)
    return toast('Posted in this preview only')
  }
  delete drafts[n.id]
  addReply(data, n, v, quote)
  s.replies = true
  compose()
  controls()
  // Pick up at your own line, so you hear it in the conversation.
  at = [Math.max(0, lines.findIndex((l) => l.turn === n.thread.length)), 0]
  light(true)
  if (s.was) play(true)
}

wire(data, { onPerson: person, onReply: (n) => mic(n), onSave: () => s.filter === 'saved' && !s.only && tune({}, s.i, false) })
quoteOnSelect((id, t) => mic(data.byId.get(id), t))
const find = palette(data, {
  onPerson: person,
  onNote: see,
  commands: () => [
    { label: 'Write a note', key: 'N', icon: 'pen', run: () => mic('new') },
    { label: s.on ? 'Pause' : 'Play', key: 'Space', icon: s.on ? 'pause' : 'play', run: () => play() },
    { label: s.replies ? 'Read notes only' : 'Read replies too', icon: 'reply', run: () => { s.replies = !s.replies; queue(); reread() } },
    ...FILTERS.map(([k, t]) => ({ label: `Go to ${t}`, icon: ICON[k], run: () => station(k) })),
    ...SORTS.map(([k, t]) => ({ label: `Order by ${t.toLowerCase()}`, icon: 'feed', run: () => tune({ sort: k, only: null }) })),
    { label: theme() === 'dark' ? 'Use light mode' : 'Use dark mode', icon: 'sun', run: flipTheme }
  ]
})
const reread = () => { const l = at[0], n = lines[l]?.turn; compose(); at = [n === undefined ? 0 : Math.min(l, lines.length - 1), 0]; controls(); light(true); if (s.on) speak() }
document.addEventListener('submit', (e) => (e.preventDefault(), send()))
document.addEventListener('input', (e) => {
  if (!e.target.closest('.mic')) return
  drafts[s.mic === 'new' ? 'new' : s.mic.id] = e.target.value
  grow(e.target)
  $('.mic .pri').disabled = !e.target.value.trim()
  draft()
})
document.addEventListener('click', (e) => {
  const on = (q) => e.target.closest(q)
  let b
  if (on('#logo')) return station('all')
  if ((b = on('[data-filter]'))) return station(b.dataset.filter)
  if (on('[data-find]')) return find()
  if (on('[data-write]')) return mic('new')
  if (on('[data-back]')) return back()
  if (on('[data-play]')) return play()
  if ((b = on('[data-step]'))) return go(s.i + +b.dataset.step)
  if ((b = on('[data-go]'))) return go(+b.dataset.go)
  if (on('[data-join]')) return mic(list[s.i])
  if (on('[data-hush]')) return hush()
  if (on('[data-speed]')) { s.speed = { 1: 1.25, 1.25: 1.5, 1.5: 2, 2: 1 }[s.speed]; controls(); return s.on && speak() }
  if (on('[data-voice]')) { s.voice = !s.voice; controls(); toast(s.voice ? 'Voice on' : 'Voice off. The words keep playing.'); return s.on && speak() }
  if (on('[data-replies]')) { s.replies = !s.replies; toast(s.replies ? 'Replies are read too' : 'Notes only, no replies'); queue(); return reread() }
  if (!s.mic && (b = on('.turn')) && !on('a') && getSelection().isCollapsed) {
    // Click any word to hear it from there.
    const w = on('.w')
    const k = w ? +w.closest('.s').dataset.s : lines.findIndex((l) => l.turn === +b.dataset.turn)
    if (k < 0) return
    at = [k, w ? lines[k].spans.indexOf(w) : 0]
    hands = 0
    s.on ? speak() : light(true)
  }
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return s.mic ? hush() : s.only ? back() : s.on && play(false)
  if (e.key === 'Enter' && e.target.matches('.mic textarea') && !e.isComposing && !e.shiftKey) return (e.preventDefault(), send())
  if (typing(e)) return
  const k = e.key
  if (k === ' ' && !e.target.matches('button')) return (e.preventDefault(), play())
  if (['j', 'ArrowRight', 'k', 'ArrowLeft'].includes(k)) return (e.preventDefault(), go(s.i + (k === 'j' || k === 'ArrowRight' ? 1 : -1)))
  if (k === 'ArrowDown' || k === 'ArrowUp') {
    e.preventDefault()
    at = [clamp(at[0] + (k === 'ArrowDown' ? 1 : -1), 0, lines.length - 1), 0]
    hands = 0
    return s.on ? speak() : light(true)
  }
  const n = list[s.i]
  if (k === 'n') return (e.preventDefault(), mic('new'))
  if (!n) return
  if (k === 'r') (e.preventDefault(), mic(n))
  if (k === 'l') act(data, n, 'like')
  if (k === 's') (act(data, n, 'save'), s.filter === 'saved' && !s.only && tune({}, s.i, false))
  if (k === 'z') zap(n, 21)
})
addEventListener('pagehide', silence)
$('[data-find]').innerHTML = icon('search')
$('[data-write]').innerHTML = icon('pen')
paintLogo()
tune()
