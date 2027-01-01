import {
  $, $$, ago, clamp, clip, compact, el, esc, face, headline, hold, load, me, modal, personStats,
  rand, reduced, rich, sound, switcher, wait, zapFor
} from './shared.js'

const data = await load()
const INK = '#1b2450'
const icon = {
  reply: '<svg viewBox="0 0 24 24"><path d="M12 4c5 0 9 3 9 7s-4 7-9 7c-1 0-2-.1-3-.4L4.500 20l1-3.700C4 15 3 13.100 3 11c0-4 4-7 9-7Z"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 13.500-5.800L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.500 5.800L4 15.500M4 20v-4.500h4.500"/></svg>',
  coin: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M13 7l-4 5.500h3L11 17l4-5.500h-3Z"/></svg>',
  pet: '<svg viewBox="0 0 24 24"><path d="M12 20S3.500 14.800 3.500 8.900A4.400 4.400 0 0 1 12 7a4.400 4.400 0 0 1 8.500 1.900C20.500 14.800 12 20 12 20Z"/></svg>',
  save: '<svg viewBox="0 0 24 24"><path d="M4.500 5.500h15V13a7.500 7.500 0 0 1-15 0ZM4.500 9.500h15"/></svg>'
}

// ------------------------------------------------------------ what a familiar is
// Shape says what kind of note it is, size how much is going on, and mood what it needs.
const PAL = [
  ['#ff9a5c', '#e97237', '#ffe0c4', '#ffd166'], ['#7fd6b6', '#4fb592', '#e2fbef', '#ff8fab'],
  ['#a9b4ff', '#7e8bea', '#eceeff', '#ffd166'], ['#ffc1d3', '#f393b0', '#fff0f4', '#7fd6b6'],
  ['#ffdf6e', '#f0b92f', '#fff7d6', '#ff7d3b'], ['#8fd0f5', '#58a9db', '#e6f6ff', '#ff9a5c'],
  ['#fff6e6', '#e6d0ae', '#ffffff', '#ff7d3b'], ['#c9a2ec', '#a276cf', '#f4e9ff', '#ffdf6e']
]
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }

function moodOf(n) {
  const age = (data.now - n.at) / 3600
  if (n.replies >= 10) return ['chatter', `${n.replies} replies and still talking.`]
  if (n.replies === 0) return ['lonely', 'Nobody has answered me yet.']
  if (age > 24) return ['asleep', `Napping. ${n.replies} ${n.replies === 1 ? 'reply' : 'replies'} so far.`]
  if (n.cheers + (n.mine?.cheer ? 1 : 0) >= 10) return ['proud', `${n.cheers} people cheered me!`]
  return ['calm', `${n.replies} ${n.replies === 1 ? 'reply' : 'replies'} so far. Pull up a seat.`]
}
const kindOf = (n) => {
  const t = n.text || ''
  if (/^(gm|gn)\b/i.test(t) && t.length < 12) return /^gm/i.test(t) ? 'sun' : 'moon'
  if (n.imgs?.length || (!t && !n.draft)) return 'lens'
  if (/\?/.test(t)) return 'wonder'
  if (t.length > 300) return 'stack'
  return 'mochi'
}

let uid = 0
function draw(n, mood) {
  const h = hash(n.look || n.id)
  const [c, shade, belly, pop] = PAL[hash(n.pubkey || 'x') % PAL.length]
  const kind = kindOf(n)
  const id = 'c' + uid++
  const w = kind === 'wonder' ? 31 : 37 + (h % 5)
  const H = kind === 'wonder' ? 78 : kind === 'stack' ? 88 : 62 + ((h >> 3) % 14)
  const bodies = {
    stack: `M-34-26H34Q44-26 44-13T34 0H-34Q-44 0-44-13T-34-26ZM-30-50H30Q40-50 40-38T30-26H-30Q-40-26-40-38T-30-50ZM-24-88H24Q38-88 38-69T24-50H-24Q-38-50-38-69T-24-88Z`,
    lens: `M-39-39A39 39 0 1 1 39-39A39 39 0 1 1-39-39Z`
  }
  const body = bodies[kind] || `M0 ${-H}C${w * 0.74} ${-H} ${w + 6} ${-H * 0.56} ${w + 3} -15Q${w + 1} 1 ${w - 14} 2Q0 5 ${14 - w} 2Q${-w - 1} 1 ${-w - 3} -15C${-w - 6} ${-H * 0.56} ${-w * 0.74} ${-H} 0 ${-H}Z`
  const top = kind === 'stack' ? -88 : kind === 'lens' ? -78 : -H
  const L = `class="line"`
  const tops = {
    sprout: `<path d="M0 ${top + 2}V${top - 13}" ${L} fill="none"/><path d="M0 ${top - 12}C-19 ${top - 32}-27 ${top - 14}-24 ${top - 9}-14 ${top - 3}-5 ${top - 6} 0 ${top - 12}Z" fill="#6cc46a" ${L}/><path d="M0 ${top - 12}C15 ${top - 34} 28 ${top - 20} 25 ${top - 13} 15 ${top - 5} 6 ${top - 7} 0 ${top - 12}Z" fill="#8edb7d" ${L}/>`,
    ears: `<path d="M-29 ${top + 19}L-31 ${top - 13}L-8 ${top + 4}Z" fill="${c}" ${L}/><path d="M29 ${top + 19}L31 ${top - 13}L8 ${top + 4}Z" fill="${c}" ${L}/><path d="M-25 ${top + 7}L-26 ${top - 4}L-17 ${top + 3}Z" fill="${pop}"/><path d="M25 ${top + 7}L26 ${top - 4}L17 ${top + 3}Z" fill="${pop}"/>`,
    horns: `<path d="M-22 ${top + 10}C-34 ${top - 2}-31 ${top - 20}-21 ${top - 24}-23 ${top - 10}-15 ${top - 4}-9 ${top + 3}Z" fill="${pop}" ${L}/><path d="M22 ${top + 10}C34 ${top - 2} 31 ${top - 20} 21 ${top - 24} 23 ${top - 10} 15 ${top - 4} 9 ${top + 3}Z" fill="${pop}" ${L}/>`,
    cap: `<path d="M-41 ${top + 21}C-42 ${top - 21} 42 ${top - 21} 41 ${top + 21}Q0 ${top + 9}-41 ${top + 21}Z" fill="${pop}" ${L}/><circle cx="-15" cy="${top + 2}" r="5.500" fill="#fff"/><circle cx="11" cy="${top - 2}" r="4" fill="#fff"/><circle cx="25" cy="${top + 9}" r="3" fill="#fff"/>`,
    bunny: `<path d="M-13 ${top + 6}C-32 ${top - 38}-10 ${top - 45}-5 ${top + 3}Z" fill="${c}" ${L}/><path d="M13 ${top + 6}C27 ${top - 42} 9 ${top - 45} 5 ${top + 3}Z" fill="${c}" ${L}/>`,
    curl: `<path d="M0 ${top + 2}C-2 ${top - 12} 17 ${top - 12} 17 ${top - 25} 17 ${top - 42}-13 ${top - 40}-12 ${top - 24}" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M0 ${top + 2}C-2 ${top - 12} 17 ${top - 12} 17 ${top - 25} 17 ${top - 42}-13 ${top - 40}-12 ${top - 24}" fill="none" stroke="${pop}" stroke-width="4.500" stroke-linecap="round"/>`,
    flash: `<rect x="-14" y="${top - 13}" width="28" height="17" rx="5" fill="${pop}" ${L}/><path d="M-6 ${top - 5}H6" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
    rays: Array.from({ length: 9 }, (_, i) => { const a = Math.PI + (i / 8) * Math.PI; const cy = top + 30; return `<path d="M${Math.cos(a) * 39} ${cy + Math.sin(a) * 39}L${Math.cos(a) * 54} ${cy + Math.sin(a) * 54}" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M${Math.cos(a) * 39} ${cy + Math.sin(a) * 39}L${Math.cos(a) * 54} ${cy + Math.sin(a) * 54}" stroke="#ffcf3f" stroke-width="4.500" stroke-linecap="round"/>` }).join(''),
    night: `<path d="M-33 ${top + 21}C-28 ${top - 20} 12 ${top - 34} 42 ${top - 4} 26 ${top - 4} 25 ${top + 5} 32 ${top + 21}Q0 ${top + 9}-33 ${top + 21}Z" fill="#4a5bb5" ${L}/><circle cx="44" cy="${top - 2}" r="8" fill="#ffdf6e" ${L}/>`
  }
  const crown = { wonder: 'curl', lens: 'flash', sun: 'rays', moon: 'night' }[kind] || ['sprout', 'ears', 'horns', 'cap', 'bunny'][(h >> 7) % 5]
  const behind = ['ears', 'bunny', 'horns', 'rays'].includes(crown)
  const ey = kind === 'stack' ? -69 : kind === 'lens' ? -42 : -H * 0.52
  const sleepy = mood === 'asleep' || kind === 'moon'
  const gap = kind === 'wonder' ? 12 : 15
  const eye = (x) => `<g transform="translate(${x} ${ey})"><ellipse rx="6.500" ry="8" fill="${INK}"/><g class="pupil"><circle cx="-1.500" cy="-3" r="2.600" fill="#fff"/><circle cx="2" cy="2.500" r="1.400" fill="#fff"/></g></g>`
  const eyes = kind === 'lens'
    ? `<g transform="translate(0 ${ey})"><g class="open big"><circle r="23" fill="#fff" ${L}/><g class="pupil"><circle r="14" fill="${shade}"/><circle r="8" fill="${INK}"/><circle cx="-5" cy="-6" r="4.500" fill="#fff"/><circle cx="5" cy="5" r="2.200" fill="#fff"/></g></g></g>`
    : `<g class="open">${eye(-gap)}${eye(gap)}</g>`
  const arcs = (d) => (kind === 'lens' ? `<path d="M-15 ${ey}q15 ${d * 1.6} 30 0" ${L} fill="none"/>` : [-gap, gap].map((x) => `<path d="M${x - 7} ${ey}q7 ${d} 14 0" ${L} fill="none"/>`).join(''))
  const my = ey + (kind === 'lens' ? 29 : 13)
  const mouth = mood === 'chatter'
    ? `<ellipse class="mouth" cx="0" cy="${my + 1}" rx="6.500" ry="6.500" fill="#7a1f33"/>`
    : mood === 'lonely' ? `<ellipse cx="0" cy="${my}" rx="3" ry="3.500" fill="${INK}"/>`
      : `<path d="M-6 ${my - 2}q3 5 6 0q3 5 6 0" fill="none" stroke="${INK}" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/>`
  const cheeks = kind === 'lens' ? '' : `<ellipse cx="${-gap - 9}" cy="${ey + 10}" rx="5.500" ry="3.400" fill="#ff5d73" opacity=".55"/><ellipse cx="${gap + 9}" cy="${ey + 10}" rx="5.500" ry="3.400" fill="#ff5d73" opacity=".55"/>`
  const arm = mood === 'lonely' ? `<path class="arm" d="M${w - 3} -26C${w + 14} -30 ${w + 18} -46 ${w + 13} -55 ${w + 5} -58 ${w + 4} -44 ${w - 6} -40Z" fill="${c}" ${L}/>` : ''
  const sats = n.sats + (n.mine?.zap || 0)
  const ring = sats >= 1000 ? `<ellipse cx="0" cy="${top - (crown === 'curl' || crown === 'bunny' ? 50 : 34)}" rx="25" ry="7" fill="none" stroke="${INK}" stroke-width="10"/><ellipse cx="0" cy="${top - (crown === 'curl' || crown === 'bunny' ? 50 : 34)}" rx="25" ry="7" fill="none" stroke="#ffcf3f" stroke-width="5"/>` : ''
  const leg = (x) => `<path class="leg" d="M${x - 7} -5V11a7 7 0 0 0 14 0V-5Z" fill="${shade}" ${L}/>`
  return `<svg class="sp" viewBox="-75 -146 150 170" aria-hidden="true"><defs><clipPath id="${id}"><path d="${body}"/></clipPath></defs>
    ${leg(-14)}${leg(14)}<g class="all">${ring}${behind ? `<g class="top">${tops[crown]}</g>` : ''}${arm}
    <path d="${body}" fill="${c}"/><g clip-path="url(#${id})"><path d="M-70 10H70V-120H${w * 0.34}C${w * 0.78} -60 ${w * 0.6} -16 -70 -9Z" fill="${shade}"/><ellipse cx="0" cy="2" rx="23" ry="${kind === 'stack' ? 0 : 23}" fill="${belly}"/></g><path d="${body}" fill="none" ${L}/>
    ${behind ? '' : `<g class="top">${tops[crown]}</g>`}${cheeks}${sleepy ? `<g class="shut">${arcs(6)}</g>` : eyes}<g class="bliss">${arcs(-9)}</g>${mouth}</g>
    ${sleepy ? `<g class="zz" fill="${INK}" font-family="Zen Maru Gothic" font-weight="900"><text x="34" y="${top + 6}" font-size="21">z</text><text x="44" y="${top + 2}" font-size="15">z</text></g>` : ''}
    ${mood === 'chatter' ? `<g fill="#fff" stroke="${INK}" stroke-width="2.400"><path class="puff" d="M-48 ${top + 10}a7 7 0 1 1 9-9a6 6 0 1 1-1 11Z"/><path class="puff" d="M40 ${top + 8}a7 7 0 1 1 9-9a6 6 0 1 1-1 11Z"/></g>` : ''}</svg>`
}

// Room a familiar needs above its card, so tall ones never bump the note before.
const tall = (f) => { const b = $('svg .all', f).getBBox(); return -b.y * +f.style.getPropertyValue('--k') + 26 }
const scaleOf = (n) => clamp(0.66 + Math.log10(1 + (n.heat ?? n.cheers + n.replies * 2) + (n.mine?.zap ? Math.log10(n.mine.zap) * 8 : 0)) * 0.26, 0.62, 1.2)
function familiar(n, { k = scaleOf(n), say, label } = {}) {
  const [mood, words] = moodOf(n)
  return el(`<button type="button" class="fam ${mood}" data-fam="${n.id}" style="--k:${k.toFixed(2)};--d:${((hash(n.id) % 100) / 100).toFixed(2)}" aria-label="${esc(label || `This note's familiar. ${words}`)}">${draw(n, mood)}<span class="think">${say ?? esc(words)}</span></button>`)
}
function redraw(f, n) {
  const [mood, words] = moodOf(n)
  $('svg', f).outerHTML = draw(n, mood)
  f.classList.remove('chatter', 'lonely', 'asleep', 'proud', 'calm')
  f.classList.add(mood)
  f.style.setProperty('--k', scaleOf(n).toFixed(2))
  $('.think', f).textContent = words
}
const play = (f, cls, ms) => { f.classList.remove(cls); void f.offsetWidth; f.classList.add(cls); setTimeout(() => f.classList.remove(cls), ms) }
const squeak = (up = 1) => sound.tone(rand(500, 700) * up, { to: rand(900, 1300) * up, d: 0.13, type: 'triangle', v: 0.13 })

// ------------------------------------------------------------ little things that fly
const HEART = `<svg viewBox="0 0 24 24"><path d="M12 21S3 15 3 8.700A4.700 4.700 0 0 1 12 6.700a4.700 4.700 0 0 1 9 2C21 15 12 21 12 21Z" fill="#ff5d73" stroke="${INK}" stroke-width="2"/></svg>`
const COIN = `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#ffcf3f" stroke="${INK}" stroke-width="2"/><path d="M13.500 6l-5 7h3.500l-1.500 5 5-7H12Z" fill="${INK}"/></svg>`
function bit(svg, x, y, frames, opt) {
  if (reduced) return Promise.resolve()
  const b = el(`<div class="bit" style="left:${x}px;top:${y}px">${svg}</div>`)
  document.body.append(b)
  const a = b.animate(frames, { fill: 'forwards', ...opt })
  return a.finished.then(() => b.remove())
}
const heart = (x, y) => { const s = rand(-34, 34); bit(HEART, x, y, [{ transform: 'scale(.2)', opacity: 1 }, { transform: `translate(${s * 0.6}px,-34px) scale(1.15) rotate(${s / 3}deg)`, opacity: 1, offset: 0.4 }, { transform: `translate(${s}px,-92px) scale(.7)`, opacity: 0 }], { duration: 900, easing: 'ease-out' }) }

// ------------------------------------------------------------ poke, pet, pick up
function alive(f, n, node, api) {
  let p = null
  const dock = $('#dock')
  const targets = $$('[data-drop]', dock)
  // Measured from the screen edge, not the dock, so a quick flick lands while the dock is still rising.
  const under = (e) => e.clientY > innerHeight - 190 && targets.find((t) => { const b = t.getBoundingClientRect(); return e.clientX > b.left && e.clientX < b.right })
  f.addEventListener('pointerdown', (e) => {
    if (e.button) return
    f.setPointerCapture(e.pointerId)
    const b = f.getBoundingClientRect()
    p = { x: e.clientX, y: e.clientY, cx: b.left + b.width / 2, cy: b.top + b.height / 2, r: b.width * 0.75, rub: 0, lx: e.clientX, ly: e.clientY, beat: 0, held: false, vx: 0, rot: 0, t: performance.now() }
  })
  const swing = () => {
    if (!p?.held) return
    p.rot += (clamp(p.vx * 2.4, -48, 48) - p.rot) * 0.14
    p.vx *= 0.86
    f.style.transform = `translate(${p.dx}px,${p.dy}px) rotate(${p.rot}deg)`
    requestAnimationFrame(swing)
  }
  f.addEventListener('pointermove', (e) => {
    if (!p) return
    const step = Math.hypot(e.clientX - p.lx, e.clientY - p.ly)
    p.vx = p.vx * 0.6 + (e.clientX - p.lx) * 0.4
    p.lx = e.clientX
    p.ly = e.clientY
    if (!p.held && Math.hypot(e.clientX - p.cx, e.clientY - p.cy) > p.r) {
      p.held = true
      f.classList.remove('petted')
      f.classList.add('held')
      node.classList.add('lifted')
      dock.classList.add('up')
      document.body.classList.add('dragging')
      squeak(1.4)
      requestAnimationFrame(swing)
    }
    if (p.held) {
      p.dx = e.clientX - p.cx
      p.dy = e.clientY - p.cy + 34
      targets.forEach((t) => t.classList.toggle('over', t === under(e)))
      return
    }
    p.rub += step
    if (p.rub > 24) f.classList.add('petted')
    if (p.rub - p.beat > 46) {
      p.beat = p.rub
      heart(e.clientX, e.clientY - 24)
      sound.tone(210 + rand(0, 30), { d: 0.08, type: 'triangle', v: 0.1 })
      if (p.rub > 190 && !n.mine.cheer) api.cheer(true)
    }
  })
  const up = async (e) => {
    if (!p) return
    const was = p
    p = null
    f.classList.remove('petted')
    if (!was.held) {
      if (was.rub < 24 && e.type === 'pointerup') api.poke()
      return
    }
    const hit = e.type === 'pointerup' && under(e)
    targets.forEach((t) => t.classList.remove('over'))
    dock.classList.remove('up')
    document.body.classList.remove('dragging')
    f.classList.remove('held')
    const from = `translate(${was.dx}px,${was.dy}px) rotate(${was.rot}deg)`
    f.style.transform = ''
    if (hit && !reduced) {
      squeak(1.7)
      const send = hit.dataset.drop === 'repost'
      await f.animate([{ transform: from }, { transform: send ? `translate(${innerWidth}px,${was.dy - 380}px) rotate(500deg) scale(.6)` : `translate(${was.dx}px,${was.dy + 170}px) scale(.3)` }], { duration: send ? 620 : 300, easing: 'cubic-bezier(.4,0,.8,.6)' }).finished
      f.animate([{ transform: 'translateY(-70px) scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2,1.6,.4,1)' })
    } else if (!reduced) f.animate([{ transform: from }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,1.5,.35,1)' })
    if (hit) api[hit.dataset.drop](true)
    setTimeout(() => node.classList.remove('lifted'), 500)
  }
  f.addEventListener('pointerup', up)
  f.addEventListener('pointercancel', up)
  f.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') (e.preventDefault(), api.poke()) })
}

// ------------------------------------------------------------ note cards
function card(n) {
  const c = clip(n.text, 330)
  const node = el(`<article class="card" data-id="${n.id}" id="f-${n.id.slice(0, 12)}">
    <header>${face(n, 48)}<div><b>${esc(n.person.name)}</b><time>${ago(n.at, data.now)}</time></div></header>
    ${n.text ? `<p class="words ${n.text.length < 120 ? 'short' : ''}">${rich(c.text)}</p>` : ''}${c.cut ? '<button class="more">Read the rest</button>' : ''}
    ${n.imgs[0] ? `<button class="shot" aria-label="See the whole picture"><img src="${n.imgs[0].src}" width="${n.imgs[0].w}" height="${n.imgs[0].h}" loading="lazy" alt="Photo posted by ${esc(n.person.name)}"></button>` : ''}
    <div class="acts" role="group" aria-label="Actions for ${esc(n.person.name)}'s note">
      <button class="reply" aria-label="Replies">${icon.reply}<span></span></button>
      <button class="send1" aria-label="Repost">${icon.send}<span></span></button>
      <button class="coin" aria-label="Zap. Hold for more sats">${icon.coin}<span></span></button>
      <button class="pet" aria-label="Cheer">${icon.pet}<span></span></button>
      <button class="save" aria-label="Save to pocket">${icon.save}</button></div></article>`)
  const f = familiar(n)
  node.prepend(f)
  const put = (s, v, on, col) => { const b = $(s, node); if ($('span', b)) $('span', b).textContent = v ? compact(v) : ''; b.classList.toggle('on', !!on); b.style.setProperty('--c', col) }
  const sync = () => {
    put('.reply', n.replies)
    put('.send1', n.reposts + (n.mine.repost ? 1 : 0), n.mine.repost, 'none')
    $('.send1', node).style.color = n.mine.repost ? '#13795b' : ''
    put('.coin', n.sats + n.mine.zap, n.mine.zap, '#ffcf3f')
    put('.pet', n.cheers + (n.mine.cheer ? 1 : 0), n.mine.cheer, '#ff5d73')
    put('.save', 0, n.mine.save, '#ffcf3f')
  }
  const mouth = () => { const b = f.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height * 0.55] }
  const api = {
    poke() { play(f, 'poked', 520); squeak(); f.classList.add('told'); clearTimeout(f.t); f.t = setTimeout(() => f.classList.remove('told'), 2200) },
    async cheer(on) {
      n.mine.cheer = on
      sync()
      if (on) play(f, 'hop', 640)
    },
    repost(on) { n.mine.repost = on; sync() },
    save(on) { n.mine.save = on; sync() },
    async feed(amt, x, y) {
      const [mx, my] = mouth()
      const k = clamp(Math.round(Math.log10(amt) * 2), 2, 7)
      for (let i = 0; i < k; i++) {
        bit(COIN, x, y, [{ transform: 'scale(.4)' }, { transform: `translate(${(mx - x) / 2 + rand(-20, 20)}px,${Math.min(0, my - y) - rand(50, 110)}px) scale(1.25) rotate(240deg)`, easing: 'ease-in' }, { transform: `translate(${mx - x}px,${my - y}px) scale(.45) rotate(500deg)` }], { duration: 560, delay: i * 75, easing: 'ease-out' })
        sound.tone(1200 + i * 120, { to: 1700, d: 0.07, at: 0.5 + i * 0.075, v: 0.07 })
      }
      await wait(reduced ? 0 : 540 + k * 55)
      n.mine.zap += amt
      redraw(f, n)
      node.style.marginTop = Math.max(64, tall(f)) + 'px'
      sync()
      play(f, 'gulp', 720)
      sound.tone(170, { to: 420, d: 0.22, v: 0.16 })
    }
  }
  alive(f, n, node, api)
  $('.pet', node).onclick = async () => {
    if (n.mine.cheer) return api.cheer(false)
    f.classList.add('petted')
    const [x, y] = mouth()
    for (let i = 0; i < 4; i++) setTimeout(() => heart(x + rand(-16, 16), y - 20), i * 110)
    await wait(reduced ? 0 : 480)
    f.classList.remove('petted')
    api.cheer(true)
  }
  $('.send1', node).onclick = () => { api.repost(!n.mine.repost); if (n.mine.repost) (play(f, 'hop', 640), squeak(1.5)) }
  $('.save', node).onclick = () => { api.save(!n.mine.save); play(f, 'poked', 520) }
  const coin = $('.coin', node)
  hold(coin, {
    ms: 1500,
    onTick: (c) => { coin.style.setProperty('--charge', c); $('span', coin).textContent = zapFor(c) },
    onDone: (c) => { coin.style.setProperty('--charge', 0); sync(); if (c) { const b = $('svg', coin).getBoundingClientRect(); api.feed(zapFor(c), b.left + 12, b.top + 12) } }
  })
  $('.reply', node).onclick = () => thread(n, () => { redraw(f, n); sync() })
  $('.more', node)?.addEventListener('click', (e) => { $('.words', node).innerHTML = rich(n.text); e.target.remove() })
  $('.shot', node)?.addEventListener('click', (e) => e.currentTarget.classList.toggle('full'))
  sync()
  return node
}

// ------------------------------------------------------------ feeds
let feed = 'new'
const EMPTY = { pocket: ['Your pocket is empty', 'Pick up a familiar and drop it in, or press the pocket on any note.'], lonely: ['Everyone has company', 'Every note here has a reply. Lovely.'] }
function render() {
  let list = [...data.notes]
  if (feed === 'busy') list.sort((a, b) => b.heat - a.heat)
  else list.sort((a, b) => b.at - a.at)
  if (feed === 'lonely') list = list.filter((n) => n.replies === 0 && !n.id.startsWith('me'))
  if (feed === 'pocket') list = list.filter((n) => n.mine.save)
  const main = $('#feed')
  main.innerHTML = ''
  if (!list.length) return main.append(el(`<div class="empty"><h2>${EMPTY[feed][0]}</h2><p>${EMPTY[feed][1]}</p></div>`))
  const cols = innerWidth > 820 ? 2 : 1
  const h = Array(cols).fill(0)
  const c = Array.from({ length: cols }, () => el('<div class="col"></div>'))
  main.append(...c)
  // keep reading order: each note goes to whichever column is shorter
  list.forEach((n) => {
    const i = h.indexOf(Math.min(...h))
    c[i].append(card(n))
    const im = n.imgs[0]
    const a = c[i].lastElementChild
    a.style.marginTop = Math.max(64, tall($('.fam', a))) + 'px'
    h[i] += 260 + Math.min(n.text.length, 330) * 0.55 + (im ? Math.min(460, (520 * im.h) / im.w) : 0)
  })
}
function setFeed(f) {
  feed = f
  $$('[data-feed]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.feed === f))
  render()
}
$$('[data-feed]').forEach((b) => (b.onclick = () => { setFeed(b.dataset.feed); const y = $('#stage').offsetHeight; if (scrollY > y) scrollTo({ top: y }) }))

// The wall: eight of the liveliest notes sit where you can see them all at once.
function wall() {
  const w = $('#wall')
  w.innerHTML = ''
  const seen = new Set()
  let lens = 0 // a varied crowd reads better than a row of cameras
  const top = [...data.notes].sort((a, b) => b.heat - a.heat).filter((n) => !seen.has(n.pubkey) && seen.add(n.pubkey)).filter((n) => kindOf(n) !== 'lens' || lens++ < 3).slice(0, 8)
  const order = [5, 2, 7, 0, 4, 1, 6, 3].map((i) => top[i]).filter(Boolean)
  order.forEach((n) => {
    const say = `<b>${esc(n.person.name)}</b>${esc(headline(n, 70) || (n.imgs.length ? 'Shared a picture' : ''))}`
    const f = familiar(n, { k: clamp(scaleOf(n) * 0.98, 0.7, 1.15), say, label: `Go to ${n.person.name}'s note: ${headline(n, 70)}` })
    f.onclick = async () => {
      squeak(1.3)
      play(f, 'hop', 640)
      await wait(reduced ? 0 : 330)
      if (!$(`#f-${n.id.slice(0, 12)}`)) setFeed('busy')
      const t = $(`#f-${n.id.slice(0, 12)}`)
      t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
      await wait(reduced ? 0 : 700)
      t.classList.add('found')
      play($('.fam', t), 'hop', 640)
      setTimeout(() => t.classList.remove('found'), 850)
    }
    w.append(f)
  })
}

// Eyes follow the pointer, but only for familiars on screen.
const visible = new Set()
const io = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target))))
new MutationObserver((ms) => ms.forEach((m) => {
  m.addedNodes.forEach((x) => x.querySelectorAll && [...(x.matches('.fam') ? [x] : []), ...x.querySelectorAll('.fam')].forEach((f) => io.observe(f)))
  m.removedNodes.forEach((x) => x.querySelectorAll && x.querySelectorAll('.fam').forEach((f) => (io.unobserve(f), visible.delete(f))))
})).observe(document.body, { childList: true, subtree: true })
let look = 0
addEventListener('pointermove', (e) => {
  if (look || reduced) return
  look = requestAnimationFrame(() => {
    look = 0
    const all = [...visible].map((f) => [f, f.getBoundingClientRect()])
    all.forEach(([f, b]) => {
      const dx = e.clientX - (b.left + b.width / 2)
      const dy = e.clientY - (b.top + b.height * 0.5)
      const d = Math.hypot(dx, dy) || 1
      const k = Math.min(1, d / 120)
      f.style.setProperty('--ex', ((dx / d) * k).toFixed(2))
      f.style.setProperty('--ey', ((dy / d) * k).toFixed(2))
    })
  })
}, { passive: true })

// ------------------------------------------------------------ replying and hatching
const asNote = (r) => ({ ...r, imgs: [], cheers: 0, replies: 1, sats: 0, at: data.now, heat: 0 })
const sayRow = (r, i) => {
  const row = el(`<div class="say" style="--i:${Math.min(i, 9)}"><p><b>${esc(r.person?.name)}</b>${rich(clip(r.text, 340).text)}</p></div>`)
  const f = familiar(asNote(r), { k: 0.56, say: 'Hello!', label: `${r.person?.name}'s familiar` })
  f.onclick = () => { play(f, 'poked', 520); squeak(1.5) }
  row.prepend(f)
  return row
}
// Your familiar takes shape while you type: a question grows a curl, a long note a stack.
function brood(holder, textarea, k) {
  let last = ''
  const make = () => {
    const t = textarea.value
    const n = { ...asNote(me(t, data.now)), id: 'draft', look: 'you' + (t.trim().split(/\s+/)[0] || ''), draft: true, text: t, heat: 0 }
    const key = kindOf(n) + n.look
    if (key === last && holder.firstChild) return
    last = key
    const f = familiar(n, { k: k + Math.min(0.25, t.length / 900), say: t ? 'Is this me?' : 'Say something and I will hatch.', label: 'The familiar your note will have' })
    f.type = 'button'
    f.onclick = () => (play(f, 'poked', 520), squeak())
    holder.replaceChildren(f)
    play(f, 'gulp', 720)
    if (t) squeak(1.4)
  }
  textarea.addEventListener('input', () => { make(); textarea.style.height = 'auto'; textarea.style.height = textarea.scrollHeight + 6 + 'px' })
  make()
  return () => { last = ''; make() }
}

function thread(n, changed) {
  const node = el(`<div class="sheet" role="dialog" aria-modal="true" aria-label="Conversation"><div class="in"><button class="x" data-close>Close</button>
    <div class="lead"><b>${esc(n.person.name)}</b><p>${rich(n.text)}</p>${n.imgs[0] ? `<img class="shot" src="${n.imgs[0].src}" alt="Photo posted by ${esc(n.person.name)}">` : ''}</div>
    <div class="rows"></div><form><div class="nest"><span></span><textarea rows="1" aria-label="Your reply" placeholder="Join in" maxlength="600"></textarea></div><button class="write send">Reply</button></form></div></div>`)
  const f = familiar(n, { k: Math.min(1, scaleOf(n)) })
  f.onclick = () => (play(f, 'poked', 520), squeak())
  $('.lead', node).prepend(f)
  n.thread.forEach((r, i) => $('.rows', node).append(sayRow(r, i)))
  modal(node)
  const t = $('textarea', node)
  const reset = brood($('.nest span', node), t, 0.56)
  $('form', node).onsubmit = (e) => {
    e.preventDefault()
    if (!t.value.trim()) return t.focus()
    const r = me(t.value.trim(), data.now)
    n.thread.push(r)
    n.replies++
    const row = sayRow(r, 0)
    $('.rows', node).append(row)
    play($('.fam', row), 'hop', 640)
    redraw(f, n)
    t.value = ''
    t.style.height = ''
    reset()
    changed()
    row.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
}

$('#write').onclick = () => {
  const node = el('<div class="sheet hatch" role="dialog" aria-modal="true" aria-label="Write a note"><div class="in"><button class="x" data-close>Close</button><h2>Who will this note be?</h2><form><div class="nest"><span></span><textarea aria-label="Your note" placeholder="Ask, tell, show or ramble" maxlength="1200"></textarea></div><button class="write">Let it out</button></form></div></div>')
  const close = modal(node)
  const t = $('textarea', node)
  brood($('.nest span', node), t, 1.05)
  $('form', node).onsubmit = async (e) => {
    e.preventDefault()
    if (!t.value.trim()) return t.focus()
    const n = me(t.value.trim(), data.now)
    data.notes.push(n)
    data.byId[n.id] = n
    close()
    setFeed('new')
    scrollTo({ top: $('#stage').offsetHeight - 60, behavior: reduced ? 'auto' : 'smooth' })
    await wait(450)
    const f = $(`[data-fam="${n.id}"]`)
    if (f) (play(f, 'hop', 640), squeak())
  }
}

// ------------------------------------------------------------ someone's home: all their familiars on one wall
function person(pubkey) {
  const p = data.people[pubkey] || { name: 'You' }
  const s = personStats(data, pubkey)
  const own = s.posts.map((x) => ({ ...(data.byId[x.id] || {}), ...x, pubkey, imgs: data.byId[x.id]?.imgs || [], reposts: 0, mine: data.byId[x.id]?.mine }))
    .map((x) => ({ ...x, heat: x.cheers + x.replies * 2 })).sort((a, b) => b.heat - a.heat).slice(0, 7)
  const node = el(`<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(p.name)}"><div class="in home"><button class="x" data-close>Close</button>
    <div class="stage"><img class="scene" src="assets/street.jpg" alt=""><div class="wall"></div></div>
    <div class="body"><div class="who">${face({ pubkey, person: p }, 76).replace('data-person', 'tabindex="-1" data-self')}<h2>${esc(p.name)}</h2></div><p>${rich(clip(p.about || 'Has not written an introduction yet.', 200).text)}</p>
    <button class="write follow" aria-pressed="false">Follow</button><div class="read" aria-live="polite"></div></div></div></div>`)
  const read = $('.read', node)
  const show = (x, f) => {
    $$('.wall .fam', node).forEach((z) => z.setAttribute('aria-pressed', z === f))
    read.innerHTML = `<p>${rich(clip(x.text.replace(/https?:\S+/g, ''), 260).text) || 'Shared a picture.'}</p><p><b>${x.cheers} cheers, ${x.replies} replies, ${ago(x.at, data.now)} ago</b></p>`
    if (f) (play(f, 'hop', 640), squeak(1.2))
  }
  own.forEach((x) => {
    const f = familiar(x, { k: clamp(scaleOf(x) * 0.72, 0.5, 0.82), label: `Read: ${clip(x.text, 60).text || 'a picture'}` })
    f.onclick = () => show(x, f)
    $('.wall', node).append(f)
  })
  if (own.length) show(own[0])
  else read.innerHTML = '<p>No notes from them in the last two days.</p>'
  $('.follow', node).onclick = (e) => { const on = e.target.classList.toggle('on'); e.target.textContent = on ? 'Following' : 'Follow'; e.target.setAttribute('aria-pressed', on) }
  modal(node)
}
document.addEventListener('click', (e) => { const f = e.target.closest('[data-person]'); if (f) person(f.dataset.person) })

switcher('Familiars')
wall()
render()
let two = innerWidth > 820
addEventListener('resize', () => { if (two !== innerWidth > 820) { two = !two; render() } })
