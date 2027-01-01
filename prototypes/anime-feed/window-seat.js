import {
  $, $$, clamp, clip, clock, compact, el, esc, face, haloSVG, headline, hold, hueOf, lerp, load, me,
  modal, personStats, rand, reduced, rich, sound, switcher, zapFor
} from './shared.js'

const data = await load()
const root = document.documentElement
const icon = {
  reply: '<svg viewBox="0 0 24 24"><path d="M4 6.500C4 5 5 4 6.500 4h11C19 4 20 5 20 6.500v7c0 1.500-1 2.500-2.500 2.500H11l-4.500 4V16C5 16 4 15 4 13.500Z"/></svg>',
  plane: '<svg viewBox="0 0 24 24"><path d="M2.500 11.500 21.500 3l-5.500 17-4.500-6Zm9 2.500L21.500 3M11.500 14v6l2.300-3"/></svg>',
  lantern: '<svg viewBox="0 0 24 24"><path d="M8.500 5C5 7 4 9.500 4 12s1 5 4.500 7h7c3.500-2 4.500-4.500 4.500-7s-1-5-4.500-7ZM8.500 5V3h7v2M8.500 19v2h7v-2M4.400 9.800h15.200M4.400 14.200h15.200"/></svg>',
  bird: '<svg viewBox="0 0 24 24"><path d="M3 3.500c5 .5 8 3 9.500 7 1.700-2.200 3.700-3 5.700-2.700L21.500 9l-2.800 1.700C18.500 15.500 15 19 9.500 19L4 21l2.500-3.800C4 13.500 2.700 8.500 3 3.500Z"/></svg>',
  keep: '<svg viewBox="0 0 24 24"><path d="M6.500 3.500h11v17L12 16l-5.500 4.500Z"/></svg>'
}

// ------------------------------------------------------------ time of day
const FRAMES = [[0, 'night'], [4.6, 'night'], [6, 'dawn'], [7.8, 'day'], [15, 'day'], [16.9, 'golden'], [18.3, 'dusk'], [20, 'night'], [24, 'night']]
const PERIODS = [[0, 'Small hours', '#5570d8'], [5, 'Morning', '#d9588b'], [10, 'Midday', '#0a86cf'], [15, 'Late afternoon', '#d9601a'], [18, 'Evening', '#8a4fd3']]
const hourOf = (at) => { const d = new Date(at * 1000); return d.getHours() + d.getMinutes() / 60 }
const between = (h) => {
  const i = FRAMES.findIndex((f, k) => h >= f[0] && h <= FRAMES[k + 1][0])
  const [a, b] = [FRAMES[i], FRAMES[i + 1]]
  return [a[1], b[1], (h - a[0]) / (b[0] - a[0] || 1)]
}
const skyName = (h) => { const [a, b, t] = between(h); return t < 0.5 ? a : b }

const sky = {}
for (const k of ['night', 'dawn', 'day', 'golden', 'dusk']) {
  sky[k] = el(`<img src="assets/${k}.jpg" alt="">`)
  $('#sky').append(sky[k])
}

// ------------------------------------------------------------ the feed
let speed = 0
let stops = []
const dayName = (at) => {
  const d = Math.round((new Date(data.now * 1000).setHours(0, 0, 0, 0) - new Date(at * 1000).setHours(0, 0, 0, 0)) / 864e5)
  return d === 0 ? 'today' : d === 1 ? 'yesterday' : new Date(at * 1000).toLocaleDateString('en-GB', { weekday: 'long' })
}
const label = (p, day) =>
  p === 'Small hours' ? (day === 'today' ? 'Tonight' : `${p}, ${day}`) : `${p}, ${day}`

function card(n) {
  const name = skyName(hourOf(n.at))
  const c = clip(n.text, 360)
  const node = el(`<article class="card" data-id="${n.id}" data-sky="${name}">
    ${face(n, 66)}
    <header><b>${esc(n.person.name)}</b><time>${clock(n.at)}</time></header>
    ${n.text ? `<p class="words ${n.text.length < 130 ? 'short' : ''}">${rich(c.text)}</p>` : ''}${c.cut ? '<button class="more">Read it all</button>' : ''}
    ${n.imgs[0] ? `<button class="shot" aria-label="See the whole picture"><img src="${n.imgs[0].src}" width="${n.imgs[0].w}" height="${n.imgs[0].h}" alt="Photo posted by ${esc(n.person.name)}" loading="lazy"></button>` : ''}
    <div class="acts" role="group" aria-label="Actions for ${esc(n.person.name)}'s note">
      <button class="reply" aria-label="Replies" aria-expanded="false">${icon.reply}<span></span></button>
      <button class="plane" aria-label="Repost. Click, or drag and throw">${icon.plane}<span></span></button>
      <button class="lantern" aria-label="Zap. Hold for more sats">${icon.lantern}<span></span></button>
      <button class="bird" aria-label="Cheer">${icon.bird}<span></span></button>
      <button class="keep" aria-label="Save">${icon.keep}</button>
    </div></article>`)
  sync(node, n)
  $('.more', node)?.addEventListener('click', (e) => { $('.words', node).innerHTML = rich(n.text); e.target.remove(); measure() })
  $('.shot', node)?.addEventListener('click', (e) => { e.currentTarget.classList.toggle('full'); measure() })
  const mid = (b) => { const r = $('svg', b).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }

  $('.bird', node).onclick = (e) => {
    n.mine.cheer = !n.mine.cheer
    sync(node, n)
    if (n.mine.cheer) { air.bird(...mid(e.currentTarget), n.id); [880, 1320, 1100].forEach((f, i) => sound.tone(f, { to: f * 1.2, d: 0.09, at: i * 0.09, v: 0.07 })) }
    else air.leave(n.id)
  }
  const lantern = $('.lantern', node)
  hold(lantern, {
    ms: 1500,
    onStart: () => lantern.classList.add('lit'),
    onTick: (c) => { lantern.style.setProperty('--charge', c); $('span', lantern).textContent = zapFor(c) },
    onDone: (c) => {
      lantern.classList.remove('lit')
      const p = mid(lantern)
      lantern.style.setProperty('--charge', 0)
      if (c) { n.mine.zap += zapFor(c); air.lantern(...p, zapFor(c)); sound.tone(330, { to: 660, d: 0.7, v: 0.09 }) }
      sync(node, n)
    }
  })
  throwable($('.plane', node), n, node)
  $('.keep', node).onclick = (e) => { n.mine.save = !n.mine.save; e.currentTarget.classList.toggle('on', n.mine.save); e.currentTarget.setAttribute('aria-label', n.mine.save ? 'Saved' : 'Save') }
  $('.keep', node).style.setProperty('--c', '#ff7a9c')
  $('.reply', node).onclick = () => strings(node, n)
  return node
}

function sync(node, n) {
  const put = (s, v, on) => { const b = $(s, node); $('span', b).textContent = v ? compact(v) : ''; b.classList.toggle('on', !!on) }
  put('.reply', n.replies)
  put('.plane', n.reposts + (n.mine.repost ? 1 : 0), n.mine.repost)
  put('.lantern', n.sats + n.mine.zap, n.mine.zap)
  put('.bird', n.cheers + (n.mine.cheer ? 1 : 0), n.mine.cheer)
}

// Click for a tidy throw, or drag the plane and let it fly.
function throwable(btn, n, node) {
  let track = null
  btn.addEventListener('pointerdown', (e) => {
    if (e.button) return
    e.preventDefault()
    btn.setPointerCapture(e.pointerId)
    track = [[e.clientX, e.clientY, performance.now()]]
  })
  btn.addEventListener('pointermove', (e) => {
    if (!track) return
    track.push([e.clientX, e.clientY, performance.now()])
    if (track.length > 7) track.shift()
    if (Math.hypot(e.clientX - track[0][0], e.clientY - track[0][1]) > 6 || air.held) air.held = { x: e.clientX, y: e.clientY }
  })
  const go = (vx, vy, x, y) => {
    if (!n.mine.repost || vx) air.plane(x, y, vx || 9, vy || -6)
    if (vx) n.mine.repost = true
    else n.mine.repost = !n.mine.repost
    sync(node, n)
    sound.noise(0.3, { f: 2400, v: 0.12 })
  }
  btn.addEventListener('pointerup', (e) => {
    const [a] = track || []
    const dragged = air.held
    air.held = null
    track = null
    if (!a) return
    const dt = Math.max(16, performance.now() - a[2]) / 16
    if (dragged) go(clamp((e.clientX - a[0]) / dt, -22, 22) || 4, clamp((e.clientY - a[1]) / dt, -18, 14), e.clientX, e.clientY)
    else { const r = btn.getBoundingClientRect(); go(0, 0, r.left + 24, r.top + 20) }
  })
  btn.addEventListener('pointercancel', () => (track = air.held = null))
  btn.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    const r = btn.getBoundingClientRect()
    go(0, 0, r.left + 24, r.top + 20)
  })
}

const slip = (r, i) => `<div class="slip" style="--i:${i}">${face(r, 46)}<p><b>${esc(r.person?.name)}</b>${rich(clip(r.text, 320).text)}</p></div>`
function strings(node, n) {
  const btn = $('.reply', node)
  const open = node.nextElementSibling?.classList.contains('strings')
  btn.setAttribute('aria-expanded', !open)
  if (open) { node.nextElementSibling.remove(); return measure() }
  const s = el(`<div class="strings card-vars">${n.thread.map(slip).join('')}<div class="slip" style="--i:${n.thread.length}"><form><input aria-label="Write a reply" placeholder="${n.thread.length ? 'Tie on a reply' : 'Be the first to reply'}" maxlength="400"><button class="solid">Reply</button></form></div></div>`)
  const cs = getComputedStyle(node)
  ;['--bg', '--fg'].forEach((v) => s.style.setProperty(v, cs.getPropertyValue(v)))
  node.after(s)
  measure()
  n.thread.slice(0, 8).forEach((_, i) => sound.tone(700 + i * 90, { d: 0.15, at: i * 0.065, v: 0.04 }))
  $('form', s).onsubmit = (e) => {
    e.preventDefault()
    const i = $('input', s)
    if (!i.value.trim()) return i.focus()
    const r = me(i.value.trim(), data.now)
    n.thread.push(r)
    n.replies++
    i.value = ''
    $('form', s).parentElement.before(el(slip(r, 0)))
    sync(node, n)
    measure()
  }
}

function render() {
  const cut = [0, 14, 34][speed]
  const list = data.notes.filter((n) => n.heat >= cut || n.id.startsWith('me')).sort((a, b) => b.at - a.at)
  const groups = []
  for (const n of list) {
    const h = hourOf(n.at)
    const p = PERIODS.findLast((x) => h >= x[0])
    const day = dayName(n.at)
    const key = label(p[1], day)
    if (groups.at(-1)?.key !== key) groups.push({ key, line: p[2], notes: [] })
    groups.at(-1).notes.push(n)
  }
  const feed = $('#feed')
  feed.innerHTML = ''
  groups.forEach((g, i) => {
    const s = el(`<section style="--line:${g.line}"><div class="sign" id="stop-${i}"><h2>${g.key}</h2><div>${groups[i - 1] ? `<button data-go="${i - 1}">← ${groups[i - 1].key.split(',')[0]}</button>` : '<span></span>'}${groups[i + 1] ? `<button data-go="${i + 1}">${groups[i + 1].key.split(',')[0]} →</button>` : '<span></span>'}</div></div></section>`)
    g.notes.forEach((n) => s.append(card(n)))
    feed.append(s)
  })
  // Stops are sized by how much was going on, with the busiest note on hover.
  $('#route').innerHTML = `<svg class="train" viewBox="0 0 24 40" aria-hidden="true"><rect x="1.500" y="1.500" width="21" height="37" rx="8" fill="#ffcf3f" stroke="#17233f" stroke-width="3"/><rect x="6" y="8" width="12" height="9" rx="2.500" fill="#17233f"/><rect x="6" y="23" width="12" height="9" rx="2.500" fill="#17233f"/></svg>`
  stops = groups.map((g, i) => {
    const heat = g.notes.reduce((s, n) => s + n.heat, 0)
    const best = [...g.notes].sort((a, b) => b.heat - a.heat)[0]
    const b = el(`<button class="stop" data-go="${i}" style="--line:${g.line};--d:${Math.round(clamp(10 + Math.sqrt(heat) * 1.1, 14, 28))}px" aria-label="${g.key}, ${g.notes.length} notes"><span>${g.key.split(',')[0]}</span><i></i><div class="peek"><b>${esc(best.person.name)}</b>${esc(headline(best, 80) || 'A picture')}</div></button>`)
    $('#route').append(b)
    return { b, sign: $(`#stop-${i}`), y: 0, line: g.line }
  })
  measure()
}
document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-go]')
  if (g) $(`#stop-${g.dataset.go}`).scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  const f = e.target.closest('[data-person]')
  if (f) meet(f.dataset.person)
})
$$('[data-speed]').forEach((b) => (b.onclick = () => {
  speed = +b.dataset.speed
  $$('[data-speed]').forEach((x) => x.setAttribute('aria-pressed', x === b))
  render()
  scrollTo({ top: 0 })
}))

// Hovering a face shows that person's halo in the sky.
const skyhalo = $('#skyhalo')
skyhalo.innerHTML = '<div class="plain"></div><div class="theirs"></div>'
let meeting = null
const showHalo = (pk) => { $('.theirs', skyhalo).innerHTML = haloSVG(pk); skyhalo.classList.add('meet') }
document.addEventListener('pointerover', (e) => { const f = e.target.closest?.('.face'); if (f && !meeting) showHalo(f.dataset.person) })
document.addEventListener('pointerout', (e) => { if (e.target.closest?.('.face') && !meeting) skyhalo.classList.remove('meet') })

// ------------------------------------------------------------ scroll drives time and travel
let anchors = []
let W = innerWidth
let H = innerHeight
function measure() {
  W = innerWidth
  H = innerHeight
  anchors = $$('.card').map((c) => ({ y: c.getBoundingClientRect().top + scrollY + c.offsetHeight / 2, at: data.byId[c.dataset.id].at }))
  stops.forEach((s) => (s.y = s.sign.getBoundingClientRect().top + scrollY - (W > 760 ? 40 : 134)))
  const vertical = W > 760
  stops.forEach((s, i) => (s.b.style[vertical ? 'top' : 'left'] = (i / Math.max(1, stops.length - 1)) * 100 + '%'))
  for (const c of [world, airc]) { c.width = W * dpr; c.height = H * dpr }
}
function timeAt(y) {
  if (!anchors.length) return data.now
  let i = anchors.findIndex((a) => a.y > y)
  if (i === 0) return anchors[0].at
  if (i < 0) return anchors.at(-1).at
  const [a, b] = [anchors[i - 1], anchors[i]]
  return lerp(a.at, b.at, (y - a.y) / (b.y - a.y))
}

const dpr = Math.min(devicePixelRatio, 2)
const world = $('#world')
const airc = $('#air')
const wx = world.getContext('2d')
const ax = airc.getContext('2d')
let hour = hourOf(data.now)
let pan = 0
let travel = 0
let lastY = scrollY
let speedNow = 0
let weights = {}
const halo = { x: 0, y: 0, s: 1 }

function paintSky() {
  const [a, b, t] = between(hour)
  const h = H * 1.14
  const w = Math.max(h * (1672 / 941), W * 1.1)
  const hh = w / (1672 / 941)
  const x = -pan * (w - W)
  weights = {}
  for (const k in sky) {
    const s = sky[k].style
    const o = k === a ? 1 : k === b ? t : 0
    if (o) weights[k] = o
    s.opacity = o
    s.visibility = o ? 'visible' : 'hidden'
    s.zIndex = k === b && a !== b ? 2 : 1
    s.width = w + 'px'
    s.transform = `translate3d(${x}px,${-(hh - H) * 0.8}px,0)`
  }
  return { w, h: hh, x, y: -(hh - H) * 0.8 }
}

// Poles and wires slide past; they carry the feeling of being on the move.
function paintRails(dark) {
  wx.setTransform(dpr, 0, 0, dpr, 0, 0)
  wx.clearRect(0, 0, W, H)
  const gap = Math.max(780, W * 0.8)
  const c = dark ? '9,14,38' : '33,48,86'
  const first = -(travel % gap)
  const blur = clamp(Math.abs(speedNow) * 0.5, 0, 26)
  for (let x = first - gap; x < W + gap; x += gap) {
    wx.strokeStyle = `rgba(${c},.75)`
    wx.lineWidth = 1.7
    for (const [dy, sag, dx] of [[0.09, 58, -46], [0.09, 66, 46], [0.155, 74, -30], [0.155, 50, 30]]) {
      wx.beginPath()
      wx.moveTo(x + dx, H * dy)
      wx.quadraticCurveTo(x + gap / 2, H * dy + sag, x + gap + dx, H * dy)
      wx.stroke()
    }
    const bar = (px, py, w, h, a = 1) => {
      wx.fillStyle = `rgba(${c},${a})`
      wx.fillRect(px - blur, py, w + blur * 2, h)
    }
    const a = 0.94 - blur * 0.02
    bar(x - 8, H * 0.05, 16, H, a)
    bar(x - 62, H * 0.09, 124, 7, a)
    bar(x - 44, H * 0.155, 88, 6, a)
    bar(x + 8, H * 0.21, 26, 46, a)
  }
}

// ------------------------------------------------------------ things you have released
const air = {
  birds: [], lanterns: [], planes: [], held: null,
  bird(x, y, id) { this.birds.push({ id, x, y, vx: 3, vy: -8, p: rand(0, 6), k: rand(0.8, 1.25), slot: this.birds.length, t: 0 }) },
  leave(id) { const b = this.birds.find((z) => z.id === id); if (b) b.gone = true },
  lantern(x, y, amt) {
    this.lanterns.push({ x, y, tx: rand(W * 0.42, W * 0.9), ty: rand(H * 0.12, H * 0.44), k: 0.55 + Math.log10(amt) * 0.27, p: rand(0, 6), t: 0 })
    if (this.lanterns.length > 40) this.lanterns.shift()
  },
  plane(x, y, vx, vy) { this.planes.push({ x, y, vx, vy, t: 0, trail: [] }) }
}
function drawPlane(x, y, a, s = 1) {
  ax.save()
  ax.translate(x, y)
  ax.rotate(a)
  if (Math.cos(a) < 0) ax.scale(1, -1)
  ax.scale(s, s)
  ax.shadowColor = 'rgba(0,20,60,.35)'
  ax.shadowBlur = 10
  ax.shadowOffsetY = 6
  ax.fillStyle = '#fff'
  ax.beginPath(); ax.moveTo(30, 0); ax.lineTo(-22, -17); ax.lineTo(-13, 0); ax.fill()
  ax.shadowColor = 'transparent'
  ax.fillStyle = '#c4d8f0'
  ax.beginPath(); ax.moveTo(30, 0); ax.lineTo(-13, 0); ax.lineTo(-17, 13); ax.fill()
  ax.fillStyle = '#e9f2fc'
  ax.beginPath(); ax.moveTo(30, 0); ax.lineTo(-15, 4); ax.lineTo(-24, 11); ax.fill()
  ax.restore()
}
function paintAir(t, dark, steps) {
  ax.setTransform(dpr, 0, 0, dpr, 0, 0)
  ax.clearRect(0, 0, W, H)
  const lane = W > 1000 ? [W * 0.66, W * 0.2] : [W * 0.5, W * 0.32]
  // birds keep pace with the train, one for each note you've cheered
  air.birds = air.birds.filter((b) => !(b.gone && b.x > W + 80))
  air.birds.forEach((b, i) => {
    const tx = b.gone ? W + 200 : lane[0] + Math.sin(i * 2.4 + t * 0.21) * lane[1] + Math.sin(t * 0.7 + b.p) * 16
    const ty = H * 0.3 + Math.cos(i * 1.7 + t * 0.26) * H * 0.13 + Math.sin(t * 1.1 + b.p) * 12
    for (let q = 0; q < steps; q++) {
      b.t += 0.016
      b.vx = lerp(b.vx, (tx - b.x) * 0.02, 0.045)
      b.vy = lerp(b.vy, (ty - b.y) * 0.02, 0.045)
      b.x += b.vx
      b.y += b.vy
    }
    const beat = t * (7 + Math.abs(b.vy) * 1.4) * b.k + b.p
    const f = Math.sin(beat) * (Math.sin(t * 0.6 + b.p) > 0.55 && b.t > 2 ? 0.12 : 1)
    const s = 24 * b.k
    ax.save()
    ax.translate(b.x, b.y)
    ax.rotate(clamp(b.vy * 0.06, -0.5, 0.5))
    ax.shadowColor = dark ? 'rgba(160,205,255,.9)' : 'rgba(0,30,80,.35)'
    ax.shadowBlur = dark ? 14 : 6
    const wing = (dx, c) => {
      ax.fillStyle = c
      ax.beginPath()
      ax.moveTo(s * 0.32 + dx, -1)
      ax.quadraticCurveTo(s * 0.24 + dx, -s * 0.62 * f, -s * 0.34 + dx, -s * 1.18 * f)
      ax.quadraticCurveTo(-s * 0.2 + dx, -s * 0.42 * f, -s * 0.28 + dx, 1)
      ax.fill()
    }
    wing(s * 0.16, '#cfe0f2')
    ax.fillStyle = '#fff'
    ax.beginPath()
    ax.moveTo(s * 0.82, -s * 0.05)
    ax.quadraticCurveTo(s * 0.5, -s * 0.26, s * 0.16, -s * 0.12)
    ax.lineTo(-s * 0.86, -s * 0.12)
    ax.lineTo(-s * 0.62, s * 0.05)
    ax.quadraticCurveTo(s * 0.2, s * 0.34, s * 0.82, -s * 0.05)
    ax.fill()
    ax.shadowColor = 'transparent'
    wing(0, '#fff')
    ax.restore()
  })
  // every zap leaves a lantern in the sky
  air.lanterns.forEach((l) => {
    l.t += 0.016 * steps
    const k = clamp(l.t / 7, 0, 1)
    const e = 1 - (1 - k) ** 2.2
    const x = lerp(l.x, l.tx, e) + Math.sin(t * 0.5 + l.p) * 9 * (1 + e)
    const y = lerp(l.y, l.ty, e) + Math.cos(t * 0.4 + l.p) * 6
    const s = l.k * lerp(1.5, 0.62, e)
    ax.save()
    ax.translate(x, y)
    ax.rotate(Math.sin(t * 0.7 + l.p) * 0.07)
    ax.scale(s, s)
    const g = ax.createRadialGradient(0, 8, 2, 0, 0, 84)
    g.addColorStop(0, `rgba(255,190,90,${dark ? 0.75 : 0.5})`)
    g.addColorStop(1, 'rgba(255,150,50,0)')
    ax.fillStyle = g
    ax.fillRect(-90, -90, 180, 180)
    const p = ax.createLinearGradient(0, -30, 0, 28)
    p.addColorStop(0, '#ff8a2e')
    p.addColorStop(0.75, '#ffd27a')
    p.addColorStop(1, '#fff3c4')
    ax.fillStyle = p
    ax.beginPath()
    ax.moveTo(-17, -28)
    ax.quadraticCurveTo(0, -36, 17, -28)
    ax.quadraticCurveTo(27, 0, 17, 26)
    ax.lineTo(-17, 26)
    ax.quadraticCurveTo(-27, 0, -17, -28)
    ax.fill()
    ax.restore()
  })
  // reposts leave as paper planes
  air.planes = air.planes.filter((p) => p.t < 400 && p.x > -200 && p.x < W + 200 && p.y > -260 && p.y < H + 200)
  air.planes.forEach((p) => {
    for (let q = 0; q < steps; q++) {
      p.t++
      const v = Math.hypot(p.vx, p.vy)
      p.vy += 0.11 - Math.min(0.2, v * 0.0125)
      p.vx += Math.sign(p.vx) * 0.035
      p.x += p.vx
      p.y += p.vy + Math.sin(p.t * 0.07) * 0.9
      p.trail.push([p.x, p.y])
      if (p.trail.length > 46) p.trail.shift()
    }
    ax.fillStyle = '#fff'
    p.trail.forEach(([a, b], i) => { if (i % 5 === 0) { ax.globalAlpha = i / 60; ax.beginPath(); ax.arc(a, b, 2.4, 0, 7); ax.fill() } })
    ax.globalAlpha = 1
    drawPlane(p.x, p.y, Math.atan2(p.vy, p.vx), 1.15)
  })
  if (air.held) drawPlane(air.held.x, air.held.y, -0.4, 1.25)
}

let owed = 0
let prev = performance.now()
function frame(now) {
  const dt = Math.min(400, now - prev)
  const ease = (ms) => (reduced ? 1 : 1 - Math.exp(-dt / ms))
  prev = now
  const t = now / 1000
  const max = Math.max(1, root.scrollHeight - H)
  const dy = scrollY - lastY
  lastY = scrollY
  speedNow = lerp(speedNow, dy, 0.18)
  travel += dy * 1.15 + (reduced ? 0 : Math.min(dt, 50) * 0.022)
  if (travel < 0) travel += 1e6
  const target = meeting ? meeting.hour : hourOf(timeAt(scrollY + H * 0.45))
  // ease the clock the short way round midnight
  let d = target - hour
  if (d > 12) d -= 24
  if (d < -12) d += 24
  hour = (hour + d * ease(240) + 24) % 24
  pan = lerp(pan, scrollY / max, ease(170))
  paintSky()
  const dark = ['night', 'dusk'].includes(skyName(hour))
  paintRails(dark)
  owed += dt / 16.667
  const steps = Math.min(12, Math.floor(owed))
  owed -= Math.floor(owed)
  paintAir(t, dark, steps)

  const arc = clamp((((hour - 5.5 + 24) % 24) % 12.5) / 12.5, 0, 1)
  const gx = meeting ? (W > 900 ? W * 0.72 : W * 0.5) : lerp(W > 1000 ? W * 0.6 : W * 0.3, W * 0.84, arc)
  const gy = meeting ? (W > 900 ? H * 0.5 : H * 0.21) : H * (0.34 - Math.sin(arc * Math.PI) * 0.15)
  halo.x = lerp(halo.x || gx, gx, ease(280))
  halo.y = lerp(halo.y || gy, gy, ease(280))
  halo.s = lerp(halo.s, meeting ? (W > 900 ? Math.min(H, W * 0.5) / 420 : 0.72) : W > 760 ? 1 : 0.6, ease(230))
  skyhalo.style.transform = `translate3d(${halo.x}px,${halo.y}px,0) scale(${halo.s})`

  if (stops.length) {
    let i = stops.findLastIndex((s) => scrollY >= s.y - 4)
    i = Math.max(0, i)
    const a = stops[i]
    const b = stops[i + 1]
    const f = b ? clamp((scrollY - a.y) / (b.y - a.y), 0, 1) : 0
    const p = ((i + f) / Math.max(1, stops.length - 1)) * 100 + '%'
    const tr = $('.train')
    if (W > 760) (tr.style.top = p, (tr.style.left = ''))
    else (tr.style.left = p, (tr.style.top = ''))
    root.style.setProperty('--line', a.line)
  }
  requestAnimationFrame(frame)
}

// ------------------------------------------------------------ meeting someone
function meet(pubkey) {
  const p = data.people[pubkey] || { name: 'You' }
  const s = personStats(data, pubkey)
  const peak = s.posts.length ? s.hours.indexOf(Math.max(...s.hours)) : Math.floor(hour)
  meeting = { hour: peak + 0.5 }
  showHalo(pubkey)
  document.body.classList.add('meeting-on')
  const when = (h) => `${String(h).padStart(2, '0')}:00`
  const hue = hueOf(pubkey)
  const top = Math.max(1, ...s.hours)
  const ticks = s.hours.map((c, h) => {
    const a = ((h - 6) / 24) * Math.PI * 2
    const r = c ? 53 + (c / top) * 9 : 50.6
    const q = (z) => `${(Math.cos(a) * z).toFixed(2)} ${(Math.sin(a) * z).toFixed(2)}`
    return `<path d="M${q(50)}L${q(r)}" stroke="currentColor" stroke-width="${c ? 3.6 : 1}" stroke-linecap="round"/>${h % 6 ? '' : `<text x="${(Math.cos(a) * 68).toFixed(1)}" y="${(Math.sin(a) * 68 + 1.8).toFixed(1)}" text-anchor="middle" fill="currentColor">${String(h).padStart(2, '0')}</text>`}`
  }).join('')
  const big = W > 900
  const size = big ? Math.min(H, W * 0.5) * 0.98 : 250
  const node = el(`<div class="meeting" role="dialog" aria-modal="true" aria-label="${esc(p.name)}">
    <svg class="dial" viewBox="-75 -75 150 150" style="width:${size}px;height:${size}px;left:${(big ? W * 0.72 : W * 0.5) - size / 2}px;top:${(big ? H * 0.5 : H * 0.21) - size / 2}px" aria-hidden="true">${ticks}</svg>
    <div class="pass"><div class="pic">${p.pic ? `<img src="${p.pic}" alt="">` : `<span style="background:hsl(${hue} 60% 80%)">${esc([...p.name][0])}</span>`}</div>
    <h2>${esc(p.name)}</h2><p>${rich(clip(p.about || 'Has not written an introduction yet.', 200).text)}</p>
    ${s.posts.length > 1 ? `<p>${s.posts.length > 3 ? `<b>Usually around at ${when(peak)}.</b> ` : ''}${s.posts.length} notes in the last two days, with ${s.cheers} cheers and ${s.replies} replies.</p>` : ''}
    <div class="row"><button class="solid follow" aria-pressed="false">Ride together</button><button class="ghostly" data-close>Back to the feed</button></div>
    <ul>${s.posts.filter((x) => x.text).sort((a, b) => b.at - a.at).slice(0, 5).map((x) => `<li><b>${clock(x.at)}</b>${esc(clip(x.text.replace(/https?:\S+/g, ''), 110).text)}</li>`).join('')}</ul></div></div>`)
  $('.follow', node).onclick = (e) => { const on = e.target.classList.toggle('on'); e.target.textContent = on ? 'Following' : 'Ride together'; e.target.setAttribute('aria-pressed', on) }
  modal(node, () => { meeting = null; skyhalo.classList.remove('meet'); document.body.classList.remove('meeting-on') })
  sound.tone(440, { to: 880, d: 0.5, v: 0.08 })
}

// ------------------------------------------------------------ writing on the fogged window
$('#write').onclick = () => {
  const node = el('<div class="fog" role="dialog" aria-modal="true" aria-label="Write a note on the window"><canvas></canvas><textarea aria-label="Your note" maxlength="280"></textarea><div class="row"><button class="ghostly" data-close>Never mind</button><button class="ghostly wipe">Fog it up again</button><button class="solid">Post</button></div></div>')
  document.body.classList.add('fogged')
  let alive = true
  const close = modal(node, () => { alive = false; document.body.classList.remove('fogged'); $('#sky').style.filter = '' })
  const c = $('canvas', node)
  const g = c.getContext('2d')
  const t = $('textarea', node)
  const w = W
  const h = H
  c.width = w * dpr
  c.height = h * dpr
  // frozen, blurred view of the outside world becomes the condensation
  const fog = document.createElement('canvas')
  fog.width = w
  fog.height = h
  const f = fog.getContext('2d')
  const box = paintSky()
  f.filter = 'blur(26px)'
  for (const k in weights) { f.globalAlpha = weights[k]; f.drawImage(sky[k], box.x, box.y, box.w, box.h) }
  f.globalAlpha = 1
  f.filter = 'none'
  f.fillStyle = 'rgba(232,241,248,.72)'
  f.fillRect(0, 0, w, h)
  for (let i = 0; i < 1500; i++) { f.fillStyle = `rgba(255,255,255,${rand(0.05, 0.28)})`; f.beginPath(); f.arc(rand(0, w), rand(0, h), rand(0.5, 2.2), 0, 7); f.fill() }
  const strokes = document.createElement('canvas')
  strokes.width = w * dpr
  strokes.height = h * dpr
  const s = strokes.getContext('2d')
  s.scale(dpr, dpr)
  s.lineCap = s.lineJoin = 'round'
  const drips = []
  let size = 84
  let lines = []
  const wrap = () => {
    const width = Math.min(900, w - 56)
    for (size = w < 760 ? 58 : 92; size > 26; size -= 3) {
      g.font = `${size}px "Caveat Brush", cursive`
      lines = []
      for (const para of t.value.split('\n')) {
        let line = ''
        for (const word of para.split(' ')) {
          if (g.measureText(line + word).width > width && line) { lines.push(line.trimEnd()); line = '' }
          line += word + ' '
        }
        lines.push(line.slice(0, -1))
      }
      if (lines.length * size * 1.08 < h * 0.6) break
    }
  }
  let last = null
  const down = (e) => { last = [e.clientX, e.clientY]; stroke(e) }
  const stroke = (e) => {
    if (!last) return
    s.lineWidth = 30
    s.beginPath()
    s.moveTo(...last)
    s.lineTo(e.clientX, e.clientY)
    s.stroke()
    last = [e.clientX, e.clientY]
    if (Math.random() < 0.05) drips.push({ x: e.clientX, y: e.clientY + 12, l: 0, m: rand(30, 170), v: rand(0.3, 1.2) })
  }
  c.onpointerdown = (e) => { c.setPointerCapture(e.pointerId); down(e) }
  c.onpointermove = stroke
  c.onpointerup = () => { last = null; t.focus() }
  t.oninput = () => {
    wrap()
    sound.noise(0.05, { f: 3800, v: 0.06 })
    const y = h * 0.42 + (lines.length * size * 1.08) / 2 - size * 0.32
    if (Math.random() < 0.3) drips.push({ x: w / 2 + g.measureText(lines.at(-1)).width / 2 - 8, y, l: 0, m: rand(24, 150), v: rand(0.25, 0.9) })
  }
  wrap()
  const draw = (now) => {
    if (!alive) return
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.globalCompositeOperation = 'source-over'
    g.clearRect(0, 0, w, h)
    g.drawImage(fog, 0, 0)
    g.globalCompositeOperation = 'destination-out'
    g.drawImage(strokes, 0, 0, w, h)
    g.font = `${size}px "Caveat Brush", cursive`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const lh = size * 1.08
    const y0 = h * 0.42 - ((lines.length - 1) * lh) / 2
    const empty = !t.value
    g.globalAlpha = empty ? 0.5 : 1
    ;(empty ? ['What do you see?'] : lines).forEach((l, i) => g.fillText(l, w / 2, y0 + i * lh))
    g.globalAlpha = 1
    if (now % 1000 < 560) {
      const cw = empty ? 0 : g.measureText(lines.at(-1)).width / 2 + 8
      g.fillRect(empty ? w / 2 - g.measureText('What do you see?').width / 2 - 14 : w / 2 + cw, y0 + (lines.length - 1) * lh - size * 0.36, 5, size * 0.72)
    }
    drips.forEach((d) => { d.l = Math.min(d.m, d.l + d.v); g.beginPath(); g.roundRect(d.x - 2, d.y, 4, d.l, 2); g.fill(); g.beginPath(); g.arc(d.x, d.y + d.l, 4.2, 0, 7); g.fill() })
    requestAnimationFrame(draw)
  }
  requestAnimationFrame(draw)
  $('.wipe', node).onclick = () => { s.clearRect(0, 0, w, h); drips.length = 0; t.value = ''; wrap(); t.focus() }
  $('.solid', node).onclick = () => {
    if (!t.value.trim()) return t.focus()
    const n = me(t.value.trim(), data.now)
    data.notes.push(n)
    data.byId[n.id] = n
    render()
    close()
    scrollTo({ top: 0 })
    air.plane(w / 2, h * 0.45, 10, -5)
  }
}

switcher('Window Seat')
render()
document.fonts.ready.then(measure)
addEventListener('resize', measure)
new ResizeObserver(measure).observe($('#feed'))
requestAnimationFrame(frame)
