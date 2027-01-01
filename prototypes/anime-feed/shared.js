// Shared by all three directions: data, local-only state, halos, text, sound.
// Nothing here talks to Nostr. Every reaction stays in this browser tab.

export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
export const $ = (s, r = document) => r.querySelector(s)
export const $$ = (s, r = document) => [...r.querySelectorAll(s)]
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const rand = (a, b) => a + Math.random() * (b - a)
export const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export function el(html) {
  const t = document.createElement('template')
  t.innerHTML = html.trim()
  return t.content.firstElementChild
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c])

export async function load() {
  const data = await (await fetch('data/snapshot.json')).json()
  data.notes.forEach((n) => {
    n.person = data.people[n.pubkey]
    n.heat = n.cheers + n.replies * 2 + n.reposts * 3 + Math.log10(1 + n.sats) * 4
    n.thread.forEach((r) => (r.person = data.people[r.pubkey]))
    n.mine = { cheer: false, repost: false, save: false, zap: 0 }
  })
  data.byId = Object.fromEntries(data.notes.map((n) => [n.id, n]))
  return data
}

export const ago = (at, now) => {
  const h = (now - at) / 3600
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`
  if (h < 24) return `${Math.round(h)} h`
  return `${Math.round(h / 24)} d`
}
export const clock = (at) =>
  new Date(at * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
export const compact = (n) =>
  n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.0', '') + 'k' : String(n)

export function rich(text) {
  return esc(text)
    .replace(/https?:\/\/[^\s<]+/g, (u) => {
      const clean = u.replace(/^https?:\/\/(www\.)?/, '')
      return `<a href="${u}" target="_blank" rel="noopener noreferrer">${clean.length > 34 ? clean.slice(0, 32) + '…' : clean}</a>`
    })
    .replace(/(^|\s)#([\p{L}\d_]+)/gu, '$1<b class="tag">#$2</b>')
    .replace(/@friend/g, '<b class="tag">@friend</b>')
    .replace(/:[a-z]+_?[a-z]*:/g, '')
    .replace(/\n/g, '<br>')
}

export function clip(text, max) {
  if (text.length <= max) return { text, cut: false }
  const at = text.lastIndexOf(' ', max)
  return { text: text.slice(0, at > 0 ? at : max).replace(/[\s,.;:]+$/, '') + '…', cut: true }
}

// ---------------------------------------------------------------- halos
// A halo is drawn from the 32 bytes of a public key. Names and pictures can be
// copied by an impersonator. The halo can't, so it doubles as an identity check.
const bytes = (hex) => hex.match(/../g).map((x) => parseInt(x, 16))
export const hueOf = (pubkey) => Math.round((parseInt(pubkey.slice(8, 12), 16) / 65535) * 360)

export function haloSVG(pubkey, { mono = false, weight = 1 } = {}) {
  const b = bytes(pubkey)
  const hue = hueOf(pubkey)
  const c1 = mono ? 'currentColor' : `hsl(${hue} 92% 62%)`
  const c2 = mono ? 'currentColor' : `hsl(${(hue + 40 + (b[5] % 90)) % 360} 95% 70%)`
  const pt = (r, a) => [(r * Math.cos(a)).toFixed(2), (r * Math.sin(a)).toFixed(2)]
  let out = ''
  const ring = (r, kind, n, w, c) => {
    const len = 2 * Math.PI * r
    if (kind === 0) return `<circle r="${r}" stroke="${c}" stroke-width="${w}"/>`
    if (kind === 1)
      return `<circle r="${r}" stroke="${c}" stroke-width="${w}" stroke-dasharray="${(len / n) * 0.7} ${(len / n) * 0.3}"/>`
    if (kind === 2)
      return `<circle r="${r}" stroke="${c}" stroke-width="${w * 1.5}" stroke-linecap="round" stroke-dasharray="0 ${len / (n * 3)}"/>`
    const teeth = Array.from({ length: n * 2 }, (_, i) => {
      const a = (i / (n * 2)) * Math.PI * 2
      return `M${pt(r - 2, a)}L${pt(r + 4, a)}`
    }).join('')
    return `<circle r="${r}" stroke="${c}" stroke-width="${w * 0.6}"/><path d="${teeth}" stroke="${c}" stroke-width="${w * 0.8}"/>`
  }
  const n1 = 3 + (b[2] % 6)
  out += `<g class="h-a">${ring(40, b[1] % 2, n1, 5 * weight, c1)}</g>`
  out += `<g class="h-b">${ring(29 + (b[3] % 4), 1 + (b[4] % 3), 4 + (b[6] % 7), 2.6 * weight, c2)}</g>`
  const n = 2 + (b[7] % 5)
  const shape = b[8] % 5
  let orn = ''
  for (let i = 0; i < n; i++) {
    const deg = (i / n) * 360
    const s = [
      `<path d="M0-8L4 0 0 8-4 0Z"/>`,
      `<circle r="4.4"/>`,
      `<path d="M0-8C5-3 5 3 0 6-5 3-5-3 0-8Z"/>`,
      `<path d="M-1.6-7h3.2v5.4H7v3.2H1.6V7h-3.2V1.6H-7v-3.2h5.4Z"/>`,
      `<path d="M0-7L2-2 7 0 2 2 0 7-2 2-7 0-2-2Z"/>`
    ][shape]
    orn += `<g transform="rotate(${deg}) translate(0-47)">${s}</g>`
  }
  out += `<g class="h-c" fill="${c2}" stroke="none">${orn}</g>`
  if (b[9] % 3 === 0) out += `<g class="h-b">${ring(20, b[10] % 3, 5, 2 * weight, c1)}</g>`
  return `<svg class="halo-svg" viewBox="-58 -58 116 116" fill="none" aria-hidden="true">${out}</svg>`
}

export function face(note, size = 44, cls = '') {
  const p = note.person || {}
  const hue = hueOf(note.pubkey)
  const initial = esc([...(p.name || '?')][0])
  const pic = p.pic
    ? `<img src="${p.pic}" alt="" loading="lazy" draggable="false">`
    : `<span class="initial" style="background:hsl(${hue} 60% 78%);color:hsl(${hue} 60% 22%)">${initial}</span>`
  return `<button class="face ${cls}" style="--s:${size}px;--hue:${hue}" data-person="${note.pubkey}" aria-label="Open ${esc(p.name)}'s profile"><span class="ring3d">${haloSVG(note.pubkey, { weight: 1.5 })}</span><span class="pic">${pic}</span></button>`
}

export function personStats(data, pubkey) {
  const a = data.activity[pubkey] || []
  const hours = Array(24).fill(0)
  a.forEach((x) => hours[new Date(x.at * 1000).getHours()]++)
  const sum = (k) => a.reduce((s, x) => s + x[k], 0)
  return { posts: a, hours, cheers: sum('cheers'), replies: sum('replies'), sats: sum('sats') }
}

// The words people are actually gathering around, for each direction's discovery view.
export const headline = (n, max = 60) => {
  const t = n.text.replace(/https?:\S+/g, '').replace(/:[a-z_]+:/g, '').replace(/\s+/g, ' ').trim()
  const s = (t.match(/^.{12,}?[.!?](?=\s|$)/)?.[0] || t).replace(/[.\s]+$/, '')
  return clip(s, max).text
}

// ---------------------------------------------------------------- sound (off by default)
let ac
export const sound = {
  on: false,
  toggle() {
    this.on = !this.on
    if (this.on) ac ??= new AudioContext()
    return this.on
  },
  tone(f, { to = f, d = 0.12, type = 'sine', v = 0.12, at = 0 } = {}) {
    if (!this.on) return
    const t = ac.currentTime + at
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(v, t + 0.008)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(g).connect(ac.destination)
    o.start(t)
    o.stop(t + d + 0.02)
  },
  noise(d = 0.18, { f = 1800, v = 0.18 } = {}) {
    if (!this.on) return
    const b = ac.createBuffer(1, ac.sampleRate * d, ac.sampleRate)
    const x = b.getChannelData(0)
    for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 2
    const s = ac.createBufferSource()
    const q = ac.createBiquadFilter()
    const g = ac.createGain()
    s.buffer = b
    q.type = 'bandpass'
    q.frequency.value = f
    g.gain.value = v
    s.connect(q).connect(g).connect(ac.destination)
    s.start()
  }
}

// Hold to charge. onTick gets 0..1, onDone gets the final charge.
export function hold(node, { ms = 900, onStart, onTick, onDone }) {
  let raf = 0
  let start = 0
  const stop = (e) => {
    if (!start) return
    const c = clamp((performance.now() - start) / ms, 0, 1)
    start = 0
    cancelAnimationFrame(raf)
    onDone(e?.type === 'pointercancel' ? 0 : c, e)
  }
  node.addEventListener('pointerdown', (e) => {
    if (e.button) return
    e.preventDefault()
    node.focus({ preventScroll: true })
    node.setPointerCapture(e.pointerId)
    start = performance.now()
    onStart?.(e)
    const tick = () => {
      if (!start) return
      onTick?.(clamp((performance.now() - start) / ms, 0, 1), e)
      raf = requestAnimationFrame(tick)
    }
    tick()
  })
  node.addEventListener('pointerup', stop)
  node.addEventListener('pointercancel', stop)
  node.addEventListener('contextmenu', (e) => e.preventDefault())
  node.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
      e.preventDefault()
      onStart?.(e)
      onDone(0.1, e)
    }
  })
}

export const ZAPS = [21, 100, 500, 1000, 5000]
export const zapFor = (charge) => ZAPS[Math.min(4, Math.floor(charge * 5))]

// Modal helper: focus moves in, Escape and the backdrop close it, focus returns.
export function modal(node, onClose) {
  const before = document.activeElement
  document.body.append(node)
  document.documentElement.classList.add('locked')
  const close = async () => {
    removeEventListener('keydown', key)
    node.classList.add('leaving')
    document.documentElement.classList.remove('locked')
    await wait(reduced ? 0 : 320)
    node.remove()
    before?.focus?.({ preventScroll: true })
    onClose?.()
  }
  const key = (e) => {
    if (e.key === 'Escape') close()
    if (e.key === 'Tab') {
      const f = $$('button,a[href],textarea,input', node).filter((x) => x.offsetParent && x.tabIndex >= 0)
      if (!f.length) return
      const i = f.indexOf(document.activeElement)
      if (e.shiftKey && i <= 0) (e.preventDefault(), f.at(-1).focus())
      else if (!e.shiftKey && i === f.length - 1) (e.preventDefault(), f[0].focus())
    }
  }
  addEventListener('keydown', key)
  node.addEventListener('click', (e) => {
    if (e.target === node || e.target.closest('[data-close]')) close()
  })
  ;($('textarea', node) || $('button:not([tabindex="-1"])', node))?.focus({ preventScroll: true })
  return close
}

export function me(text, now) {
  return {
    id: 'me' + Date.now(),
    pubkey: '5ca1ab1e'.repeat(8),
    at: now,
    text,
    imgs: [],
    thread: [],
    cheers: 0,
    replies: 0,
    reposts: 0,
    sats: 0,
    heat: 0,
    person: { name: 'You', about: '' },
    mine: { cheer: false, repost: false, save: false, zap: 0 }
  }
}

// Small switcher so the three directions can be compared on the same content.
export function switcher(current) {
  const links = [
    ['first-print.html', 'First Print'],
    ['window-seat.html', 'Window Seat'],
    ['familiars.html', 'Familiars']
  ]
  const n = el(
    `<nav class="switcher" aria-label="Design directions">${links
      .map(([h, t]) => `<a href="${h}" ${t === current ? 'aria-current="page"' : ''}>${t}</a>`)
      .join('')}<button type="button" class="snd" aria-pressed="false">Sound off</button></nav>`
  )
  $('.snd', n).onclick = (e) => {
    const on = sound.toggle()
    e.target.textContent = on ? 'Sound on' : 'Sound off'
    e.target.setAttribute('aria-pressed', on)
    sound.tone(660, { to: 990 })
  }
  document.body.append(n)
}
