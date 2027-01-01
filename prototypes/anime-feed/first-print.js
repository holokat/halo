import {
  $, $$, ago, clamp, clip, compact, el, esc, face, headline, hold, hueOf, load, me, modal,
  personStats, reduced, rich, sound, switcher, wait, zapFor, haloSVG
} from './shared.js'

const data = await load()
const issue = $('#issue')
const PAPER = ['#f6c4cf', '#bfe0f5', '#f8e59a', '#c2ebd1', '#d9cdf6']
const icon = {
  cheer: '<svg viewBox="0 0 24 24"><path d="M12 20S3.5 14.8 3.5 8.9A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8.500 1.900C20.500 14.800 12 20 12 20Z"/></svg>',
  reply: '<svg viewBox="0 0 24 24"><path d="M12 4c5 0 9 3 9 7s-4 7-9 7l-5 3 .8-3.800C4.900 16 3 13.700 3 11c0-4 4-7 9-7Z"/></svg>',
  reprint: '<svg viewBox="0 0 24 24"><path d="M8 8V3.500h12.500V16H16M3.500 8H16v12.500H3.500Z"/></svg>',
  zap: '<svg viewBox="0 0 24 24"><path d="M13.500 2.500 4.500 14H11l-.8 7.500L19.500 10H13Z"/></svg>'
}

// ------------------------------------------------------------ drawing
const seeded = (s) => {
  let x = parseInt(s.replace(/[^0-9a-f]/g, '').slice(-7) || '1', 16) || 1
  return () => ((x = (x * 16807) % 2147483647) / 2147483647)
}

function focusLines(seed, n = 70, open = 0.52, cx = 50, cy = 50) {
  const r = seeded(seed)
  let d = ''
  for (let i = 0; i < n; i++) {
    const a = ((i + r() * 0.8) / n) * Math.PI * 2
    const w = 0.006 + r() * 0.02
    const inR = 50 * open * (0.85 + r() * 0.5)
    const p = (rad, ang) => `${(cx + Math.cos(ang) * rad).toFixed(1)} ${(cy + Math.sin(ang) * rad).toFixed(1)}`
    d += `M${p(inR, a)}L${p(120, a - w)}L${p(120, a + w)}Z`
  }
  return `<path d="${d}" fill="currentColor"/>`
}

// Balloon outlines are drawn to fit their words: calm, shouting or wondering.
function balloon(node, seed = 'abc') {
  $(':scope > svg', node)?.remove()
  const w = node.offsetWidth
  const h = node.offsetHeight
  if (!w) return
  const kind = node.dataset.kind
  const r = seeded(seed)
  const N = kind === 'shout' ? 34 : kind === 'wonder' ? 14 : 48
  const pts = []
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    const e = 2 / 3.1
    const sx = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e
    const sy = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e
    const k = kind === 'shout' ? (i % 2 ? 1.16 + r() * 0.14 : 0.97) : 1
    pts.push([w / 2 + (sx * w * k) / 2, h / 2 + (sy * h * k) / 2])
  }
  let body
  if (kind === 'wonder') {
    body = `M${pts[0]}` + pts.map((p, i) => {
      const q = pts[(i + 1) % N]
      const rr = Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.56
      return `A${rr} ${rr} 0 0 1 ${q}`
    }).join('') + 'Z'
  } else body = 'M' + pts.map((p) => p.map((v) => v.toFixed(1))).join('L') + 'Z'
  const left = node.dataset.tail === 'left'
  const tx = left ? -20 : w + 20
  const ty = h - 14
  const bx = left ? w * 0.12 : w * 0.88
  const tail = kind === 'wonder'
    ? `M${tx + (left ? 6 : -6)} ${ty}m-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0`
    : `M${bx} ${h * 0.55}Q${left ? 2 : w - 2} ${h * 0.86} ${tx} ${ty + 10}Q${left ? w * 0.12 : w * 0.88} ${h * 0.98} ${left ? w * 0.26 : w * 0.74} ${h * 0.86}Z`
  const both = `<path d="${body}"/>${node.dataset.tail === 'none' ? '' : `<path d="${tail}"/>`}`
  node.prepend(el(`<svg aria-hidden="true"><g fill="#17131c" stroke="#17131c" stroke-width="7.500" stroke-linejoin="round">${both}</g><g fill="#fff">${both}</g></svg>`))
}
const mood = (t) => (/!{1,}|[A-Z]{5,}/.test(t) ? 'shout' : /\?/.test(t) ? 'wonder' : 'calm')

// Real screentone: a clustered-dot screen, computed from the photo itself.
function screentone(img) {
  const W = Math.min(1000, img.naturalWidth)
  const H = Math.round((W * img.naturalHeight) / img.naturalWidth)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  c.className = 'lay ink'
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(img, 0, 0, W, H)
  const px = g.getImageData(0, 0, W, H)
  const d = px.data
  // stretch the photo to the full ink-to-paper range first
  const hist = new Uint32Array(256)
  for (let i = 0; i < d.length; i += 4) hist[(d[i] * 77 + d[i + 1] * 151 + d[i + 2] * 28) >> 8]++
  const at = (q) => { let s = 0; for (let i = 0; i < 256; i++) if ((s += hist[i]) > W * H * q) return i; return 255 }
  const lo = at(0.04)
  const hi = Math.max(lo + 40, at(0.93))
  const f = (Math.PI * 2) / 4.7
  for (let y = 0, i = 0; y < H; y++)
    for (let x = 0; x < W; x++, i += 4) {
      const l = clamp((((d[i] * 77 + d[i + 1] * 151 + d[i + 2] * 28) >> 8) - lo) / (hi - lo), 0, 1) ** 0.8
      const s = 0.5 + 0.19 * (Math.cos((x + y) * 0.707 * f) + Math.cos((x - y) * 0.707 * f))
      const v = clamp((l - s) * 3.4 + 0.5, 0, 1)
      d[i] = 23 + 232 * v
      d[i + 1] = 19 + 236 * v
      d[i + 2] = 28 + 227 * v
    }
  g.putImageData(px, 0, 0)
  return c
}

// ------------------------------------------------------------ panels
const kindOf = (n) =>
  n.imgs.length ? (n.text.length <= 6 ? 'sfx' : n.text.length > 380 ? 'mono' : 'photo') : n.text.length > 300 ? 'mono' : n.text.length > 120 ? 'talk' : 'short'

function panel(n, i, grow) {
  const kind = kindOf(n)
  const img = n.imgs[0]
  const pic = kind === 'photo' || kind === 'sfx'
  const right = i % 2 === 1
  const m = mood(n.text)
  const c = clip(n.text, kind === 'mono' ? 430 : 260)
  const more = c.cut ? '<button class="more" data-thread>Keep reading</button>' : ''
  const hot = n.heat > 45
  const tone = pic ? '' : hot
    ? `<svg class="tone tone-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${focusLines(n.id, 90, 0.95, right ? 72 : 28, 80)}</svg>`
    : `<div class="tone ${n.replies + n.cheers === 0 ? 'tone-quiet' : parseInt(n.id.slice(-1), 16) % 2 ? 'tone-dots' : 'tone-hatch'}" style="--dir:${right ? 215 : 145}deg"></div>`
  const words = kind === 'mono'
    ? `<div class="narr"><p>${rich(c.text)}</p>${more}</div>`
    : kind === 'sfx' || !n.text
      ? `<div class="talk">${face(n, 60)}</div>`
      : `<div class="talk">${face(n, kind === 'short' ? 78 : 64)}<div class="bubble ${n.text.length < 120 ? 'short' : ''}" data-kind="${m}" data-tail="${right ? 'right' : 'left'}"><p>${rich(c.text)}</p>${more}</div></div>`
  const node = el(`<article class="panel k-${kind} ${right ? 'right' : ''}" id="n-${n.id.slice(0, 12)}" data-id="${n.id}" style="--grow:${grow};--hue:${hueOf(n.pubkey)};--mh:${pic ? (n.text.length > 120 ? 620 : grow > 1.5 ? 500 : 420) : kind === 'mono' ? 240 : 270}px" tabindex="-1">
    <div class="inner">${pic ? `<img class="lay src" src="${img.src}" alt="Photo posted by ${esc(n.person.name)}"><img class="lay colour" src="${img.src}" alt="">` : tone + '<div class="wash"></div>'}
      <div class="name">${esc(n.person.name)}<time>${ago(n.at, data.now)}</time></div></div>
    ${kind === 'sfx' ? `<div class="sfx">${esc(n.text)}</div>` : ''}
    <div class="content">${kind === 'mono' ? `<div class="talk" style="margin:0">${face(n, 64)}</div>` : ''}${words}
      <div class="acts" role="group" aria-label="Actions for ${esc(n.person.name)}'s note">
        <button class="reply" data-thread aria-label="Replies">${icon.reply}<span>${n.replies || ''}</span></button>
        <button class="reprint" aria-label="Repost">${icon.reprint}<span></span></button>
        <button class="zap" aria-label="Zap. Hold for more sats">${icon.zap}<span></span></button>
        <button class="cheer" aria-label="Cheer. Hold for a big cheer">${icon.cheer}<span></span></button>
      </div></div>
    <button class="ear" aria-label="Keep this panel" aria-pressed="${n.mine.save}"></button>
    <svg class="frame" aria-hidden="true"><polygon/></svg></article>`)
  sync(node, n)
  wire(node, n)
  return node
}

function sync(node, n) {
  const put = (s, v, on) => {
    const b = $(s, node)
    $('span', b).textContent = v ? compact(v) : ''
    b.classList.toggle('on', on)
  }
  put('.cheer', n.cheers + (n.mine.cheer ? 1 : 0), n.mine.cheer)
  put('.reprint', n.reposts + (n.mine.repost ? 1 : 0), n.mine.repost)
  put('.zap', n.sats + n.mine.zap, n.mine.zap > 0)
  node.classList.toggle('cheered', n.mine.cheer)
  if (n.mine.repost && !$('.seal', node)) node.append(el('<div class="seal" title="Reprinted for your followers">増刷</div>'))
}

function pop(node, text, x, y, c, s = 54) {
  const p = el(`<div class="pop" style="left:${x}px;top:${y}px;--c:${c};--s:${s}px;rotate:${-14 + Math.random() * 20}deg">${text}</div>`)
  node.append(p)
  setTimeout(() => p.remove(), 900)
}

function wire(node, n) {
  const point = (e) => {
    const b = node.getBoundingClientRect()
    const x = (e?.clientX || b.left + b.width / 2) - b.left
    const y = (e?.clientY || b.top + b.height / 2) - b.top
    node.style.setProperty('--x', x + 'px')
    node.style.setProperty('--y', y + 'px')
    return [x, y]
  }
  node.addEventListener('pointermove', (e) => {
    if (n.mine.cheer || e.pointerType !== 'mouse') return
    if (!node.classList.contains('charging')) point(e)
    node.classList.add('peek')
  })
  node.addEventListener('pointerleave', () => node.classList.remove('peek'))

  const cheer = $('.cheer', node)
  hold(cheer, {
    ms: 800,
    onStart: (e) => (point(e), node.classList.add('charging')),
    onTick: (c) => {
      cheer.style.setProperty('--charge', n.mine.cheer ? 0 : c)
      if (!n.mine.cheer && !reduced) node.style.transform = `translate(${(Math.random() - 0.5) * c * 7}px,${(Math.random() - 0.5) * c * 7}px)`
    },
    onDone: (c, e) => {
      node.style.transform = ''
      node.classList.remove('charging', 'peek')
      cheer.style.setProperty('--charge', 0)
      const big = c >= 1 && !n.mine.cheer
      n.mine.cheer = !n.mine.cheer
      sync(node, n)
      if (!n.mine.cheer) return
      const [x, y] = point(e)
      pop(node, big ? 'ドドド' : 'ドキ', clamp(x - 90, 10, node.offsetWidth - 190), y - 100, '#ff4d7d', big ? 82 : 54)
      sound.tone(130, { to: 60, d: 0.16, v: 0.3 })
      sound.tone(150, { to: 65, d: 0.2, v: 0.3, at: 0.17 })
      if (big) cutin(n)
    }
  })

  const zap = $('.zap', node)
  hold(zap, {
    ms: 1300,
    onTick: (c) => {
      zap.style.setProperty('--charge', c)
      $('span', zap).textContent = zapFor(c)
    },
    onDone: (c, e) => {
      zap.style.setProperty('--charge', 0)
      if (!c) return sync(node, n)
      const amt = zapFor(c)
      n.mine.zap += amt
      sync(node, n)
      strike(node, amt, c, point(e)[0])
    }
  })

  $('.reprint', node).onclick = () => {
    n.mine.repost = !n.mine.repost
    $('.seal', node)?.remove()
    sync(node, n)
    if (!n.mine.repost) return
    sound.noise(0.25, { f: 2600 })
    node.classList.add('torn')
    setTimeout(() => node.classList.remove('torn'), 600)
    if (reduced) return
    const b = node.getBoundingClientRect()
    const g = node.cloneNode(true)
    g.className += ' ghost'
    g.removeAttribute('id')
    g.inert = true
    // canvases don't survive cloneNode
    const src = $('canvas', node)
    if (src) $('canvas', g).getContext('2d').drawImage(src, 0, 0)
    Object.assign(g.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px', minHeight: 0 })
    document.body.append(g)
    g.animate(
      [{ transform: 'none' }, { transform: 'translateY(-40px) rotate(-5deg) scale(1.04)', offset: 0.3 }, { transform: `translate(${innerWidth * 0.5}px,${-innerHeight}px) rotate(38deg) scale(.3)` }],
      { duration: 850, easing: 'cubic-bezier(.5,0,.6,1)' }
    ).onfinish = () => g.remove()
  }

  $('.ear', node).onclick = (e) => {
    n.mine.save = !n.mine.save
    e.currentTarget.setAttribute('aria-pressed', n.mine.save)
    e.currentTarget.setAttribute('aria-label', n.mine.save ? 'Stop keeping this panel' : 'Keep this panel')
    sound.noise(0.09, { f: 3200 })
  }
  $$('[data-thread]', node).forEach((b) => (b.onclick = () => thread(n)))
}

async function strike(node, amt, c, x) {
  const w = node.offsetWidth
  const h = node.offsetHeight
  const pts = []
  let px = x
  for (let y = -30; y <= h + 30; y += h / 7) pts.push([(px += (Math.random() - 0.5) * 110), y])
  const back = [...pts].reverse().map(([a, b]) => [a + 7 + c * 20 * Math.random(), b + 8])
  sound.noise(0.35, { f: 900, v: 0.4 })
  sound.tone(1400, { to: 90, d: 0.3, type: 'sawtooth', v: 0.08 })
  const bolt = el(`<svg class="bolt" viewBox="0 0 ${w} ${h}"><path d="M${pts.join('L')}L${back.join('L')}Z" fill="#ffe600" stroke="#17131c" stroke-width="4" stroke-linejoin="miter"/></svg>`)
  node.append(bolt)
  const size = Math.min(48 + c * 46, w / 5)
  pop(node, `+${amt}`, clamp(x - 60, 12, Math.max(12, w - 24 - `+${amt}`.length * size * 0.8)), h * 0.3, '#ffe600', size)
  if (!reduced) {
    node.classList.add('impact')
    await wait(70)
    node.classList.remove('impact')
    await wait(60)
    node.classList.add('impact')
    await wait(50)
    node.classList.remove('impact')
  }
  setTimeout(() => bolt.remove(), 520)
}

function cutin(n) {
  if (reduced) return
  const c = el(`<div class="cutin" style="--hue:${hueOf(n.pubkey)}"><i></i><b></b></div>`)
  $('#fx').append(c)
  sound.noise(0.3, { f: 700, v: 0.3 })
  setTimeout(() => c.remove(), 900)
}

// ------------------------------------------------------------ page layout
function compose(notes) {
  if (innerWidth < 760) return notes.map((n) => [[n, 1]])
  const rows = []
  const q = [...notes]
  const take = (f) => {
    const i = q.slice(0, 6).findIndex(f)
    return i < 0 ? null : q.splice(i, 1)[0]
  }
  while (q.length) {
    const n = q.shift()
    const k = kindOf(n)
    if (k === 'mono') { rows.push([[n, 2]]); continue }
    const pic = k === 'photo' || k === 'sfx'
    const tall = n.imgs[0] && n.imgs[0].h > n.imgs[0].w * 1.15
    if (pic && !tall && n.heat > 22) { rows.push([[n, 2]]); continue }
    const mate = pic
      ? take((x) => ['short', 'talk'].includes(kindOf(x))) || take((x) => kindOf(x) !== 'mono')
      : take((x) => ['photo', 'sfx'].includes(kindOf(x))) || take((x) => kindOf(x) === 'short') || take((x) => kindOf(x) === 'talk')
    if (!mate) { rows.push([[n, 2]]); continue }
    const pair = [[n, pic && tall ? 1 : 1.25], [mate, k === 'short' ? 1.25 : 1]]
    rows.push(rows.length % 2 ? pair.reverse() : pair)
  }
  return rows
}

const GAP = 11
function geometry() {
  $$('.sheet').forEach((sheet) => {
    const rows = $$('.row', sheet)
    const tilt = rows.map((_, i) => (i === rows.length - 1 ? 0 : (i % 2 ? -1 : 1) * (innerWidth < 760 ? 14 : 24)))
    rows.forEach((row, i) => {
      const up = i ? tilt[i - 1] : 0
      const dn = tilt[i]
      row.style.marginTop = i ? GAP - Math.abs(up) + 'px' : 0
      const ps = $$('.panel', row)
      const cut = (i % 2 ? -1 : 1) * 34
      ps.forEach((p, j) => (p.style.marginLeft = j ? GAP - Math.abs(cut) + 'px' : 0))
    })
    rows.forEach((row, i) => {
      const up = i ? tilt[i - 1] : 0
      const dn = tilt[i]
      const W = row.offsetWidth
      const ps = $$('.panel', row)
      const cut = (i % 2 ? -1 : 1) * 34
      const topY = (x) => Math.abs(up) * (up > 0 ? 1 - x / W : x / W)
      const botY = (x, h) => h - Math.abs(dn) * (dn > 0 ? x / W : 1 - x / W)
      ps.forEach((p, j) => {
        const w = p.offsetWidth
        const h = p.offsetHeight
        const o = p.offsetLeft
        const s = Math.abs(cut)
        const lt = j ? (cut > 0 ? s : 0) : 0
        const lb = j ? (cut > 0 ? 0 : s) : 0
        const last = j === ps.length - 1
        const rt = last ? w : cut > 0 ? w : w - s
        const rb = last ? w : cut > 0 ? w - s : w
        const pts = [[lt, topY(o + lt)], [rt, topY(o + rt)], [rb, botY(o + rb, h)], [lb, botY(o + lb, h)]].map((q) => q.map((v) => +v.toFixed(1)))
        $('.inner', p).style.clipPath = `polygon(${pts.map(([a, b]) => `${a}px ${b}px`)})`
        $('.frame polygon', p).setAttribute('points', pts.join(' '))
        const name = $('.name', p)
        name.style.left = Math.max(lt - 12, 0) + 'px'
        name.style.top = Math.max(0, topY(o + lt) - 1) + 'px'
        Object.assign($('.ear', p).style, { right: w - rt + 'px', top: topY(o + rt) + 'px' })
      })
    })
  })
  $$('.panel .bubble').forEach((b) => balloon(b, b.closest('.panel').dataset.id))
}

const inkIt = new IntersectionObserver((es) => es.forEach(async (e) => {
  if (!e.isIntersecting) return
  inkIt.unobserve(e.target)
  await e.target.decode().catch(() => {})
  if (e.target.isConnected) e.target.after(screentone(e.target))
}), { rootMargin: '900px' })

let feed = 'popular'
function render() {
  const list = feed === 'kept' ? data.notes.filter((n) => n.mine.save || n.mine.cheer) : [...data.notes]
  list.sort((a, b) => (feed === 'latest' ? b.at - a.at : b.heat - a.heat || b.at - a.at))
  if (feed === 'popular') list.sort((a, b) => (b.id.startsWith('me') ? 1 : 0) - (a.id.startsWith('me') ? 1 : 0))
  issue.innerHTML = ''
  if (!list.length) {
    issue.append(el(`<section class="page empty" style="--paper:${PAPER[1]}"><h2>Nothing kept yet</h2><p>Fold a panel's top corner, or cheer it, and it will be here.</p></section>`))
    return
  }
  const rows = compose(list)
  const per = innerWidth < 760 ? 5 : 4
  let i = 0
  for (let p = 0; p * per < rows.length; p++) {
    const page = el(`<section class="page" style="--paper:${PAPER[p % PAPER.length]}"><div class="sheet"></div></section>`)
    rows.slice(p * per, p * per + per).forEach((r) => {
      const row = el('<div class="row"></div>')
      r.forEach(([n, g]) => row.append(panel(n, i++, g)))
      page.firstElementChild.append(row)
    })
    issue.append(page)
  }
  geometry()
  $$('.src', issue).forEach((x) => inkIt.observe(x))
}

// ------------------------------------------------------------ cover: what people are talking about
function cover() {
  const top = [...data.notes].filter((n) => n.text.length > 14).sort((a, b) => b.replies * 2 + b.cheers - a.replies * 2 - a.cheers)
  const seen = new Set()
  const pick = top.filter((n) => !seen.has(n.pubkey) && seen.add(n.pubkey)).slice(0, 4)
  $('#cover').append(
    el('<h1 class="big">HALO</h1>'),
    el('<div class="art back"></div>'),
    el('<img class="art hero" src="assets/hero.png" alt="Ink drawing of a teenager with a halo leaping from a rooftop">'),
    el(`<nav class="lines" aria-label="Biggest conversations">${pick.map((n, i) => `<a href="#n-${n.id.slice(0, 12)}" style="--fs:${[42, 30, 34, 26][i]}px;--tilt:${[-3, 1, -1.5, 0.8][i]}deg">${esc(headline(n, [66, 52, 52, 44][i]))}<small>${n.replies} replies</small></a>`).join('')}</nav>`)
  )
  $$('.lines a').forEach((a) => (a.onclick = (e) => {
    e.preventDefault()
    if (feed === 'kept') setFeed('popular')
    const t = $(a.hash)
    t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' })
    setTimeout(() => (t.classList.add('zoomed'), setTimeout(() => t.classList.remove('zoomed'), 800)), reduced ? 0 : 650)
  }))
}

// ------------------------------------------------------------ the next page
function line(r, i, cls = '') {
  return `<div class="talkline ${cls}">${face(r, 52)}<div class="bubble" data-kind="${mood(r.text)}" data-tail="${i % 2 ? 'left' : 'right'}"><p><b class="n">${esc(r.person?.name)}</b>${rich(clip(r.text, 320).text)}</p></div></div>`
}
function composer(placeholder, label) {
  return `<form class="say"><div class="bubble" data-kind="calm" data-tail="none"><textarea aria-label="${placeholder}" placeholder="${placeholder}" maxlength="600"></textarea></div><button class="write">${label}</button></form>`
}
function liveBalloon(root, send) {
  const t = $('textarea', root)
  const b = t.parentElement
  const draw = () => {
    t.style.height = 'auto'
    t.style.height = t.scrollHeight + 'px'
    b.dataset.kind = mood(t.value)
    balloon(b, 'c0ffee1')
  }
  t.oninput = draw
  setTimeout(draw, 30)
  $('form', root).onsubmit = (e) => {
    e.preventDefault()
    if (t.value.trim()) (send(t.value.trim()), (t.value = ''), draw())
    else t.focus()
  }
}
function thread(n) {
  const node = el(`<div class="turn" role="dialog" aria-modal="true" aria-label="Conversation"><div class="leaf" style="--paper:${PAPER[n.id.charCodeAt(5) % 5]}"><button class="x" data-close>Close</button>
    <div class="who">${face(n, 60)}<span>${esc(n.person.name)}</span></div>
    <div class="narr"><p>${rich(n.text) || 'A picture, no words.'}</p>${n.imgs.map((i) => `<img src="${i.src}" alt="Photo posted by ${esc(n.person.name)}" width="${i.w}" height="${i.h}">`).join('')}</div>
    <div class="lines-in">${n.thread.map((r, i) => line(r, i)).join('')}</div>${n.thread.length ? '' : '<p>No one has answered yet. The first line is yours.</p>'}
    ${composer('Your line', 'Say it')}</div></div>`)
  modal(node)
  const draw = () => $$('.talkline .bubble', node).forEach((b, i) => balloon(b, n.id.slice(i)))
  setTimeout(draw, 20)
  document.fonts.ready.then(draw)
  liveBalloon(node, (text) => {
    const r = me(text, data.now)
    n.thread.push(r)
    n.replies++
    const row = el(line(r, n.thread.length - 1, 'new'))
    $('.lines-in', node).append(row)
    balloon($('.bubble', row), r.pubkey)
    row.scrollIntoView({ block: 'center', behavior: 'smooth' })
    const p = $(`[data-id="${n.id}"]`)
    if (p) $('.reply span', p).textContent = n.replies
    sound.tone(520, { to: 780 })
  })
}

$('#write').onclick = () => {
  const node = el(`<div class="turn" role="dialog" aria-modal="true" aria-label="Write a note"><div class="leaf" style="--paper:${PAPER[2]}"><button class="x" data-close>Close</button><h2 class="big" style="font-size:44px;line-height:1.05">Your panel</h2>${composer('What happens next?', 'Print it')}</div></div>`)
  const close = modal(node)
  liveBalloon(node, async (text) => {
    data.notes.unshift(me(text, data.now))
    data.byId[data.notes[0].id] = data.notes[0]
    close()
    setFeed(feed === 'kept' ? 'latest' : feed)
    issue.scrollIntoView({ behavior: 'smooth' })
  })
}

function person(pubkey) {
  const p = data.people[pubkey] || { name: 'You' }
  const s = personStats(data, pubkey)
  const plural = (n, w) => `${compact(n)} ${w}${n === 1 ? '' : 's'}`
  const node = el(`<div class="intro" role="dialog" aria-modal="true" aria-label="${esc(p.name)}" style="--hue:${hueOf(pubkey)}">
    <div class="stagep"><svg class="rays" viewBox="0 0 100 100" preserveAspectRatio="none">${focusLines(pubkey, 110, 0.9)}</svg>${face({ pubkey, person: p }, 270).replace('data-person', 'tabindex="-1" data-self')}</div>
    <div class="bio"><button class="x" data-close>Close</button><h2>${esc(p.name)}</h2><p>${rich(clip(p.about || 'Has not written an introduction yet.', 200).text)}</p>
    <button class="write follow" aria-pressed="false">Join their story</button>
    ${s.posts.length ? `<p>In the last two days: ${plural(s.posts.length, 'note')}, ${plural(s.cheers, 'cheer')}, ${plural(s.replies, 'reply').replace('replys', 'replies')} and ${plural(s.sats, 'sat')}.</p><ul>${s.posts.sort((a, b) => b.cheers - a.cheers).filter((x) => x.text).slice(0, 6).map((x) => `<li><span>${x.cheers} ♥</span>${esc(clip(x.text.replace(/https?:\S+/g, ''), 120).text)}</li>`).join('')}</ul>` : ''}</div></div>`)
  modal(node)
  sound.noise(0.25, { f: 1200, v: 0.3 })
  $('.follow', node).onclick = (e) => {
    const on = e.target.classList.toggle('on')
    e.target.textContent = on ? 'Following' : 'Join their story'
    e.target.setAttribute('aria-pressed', on)
  }
}
document.addEventListener('click', (e) => {
  const f = e.target.closest('[data-person]')
  if (f) person(f.dataset.person)
})

function setFeed(f) {
  feed = f
  $$('[data-feed]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.feed === f))
  render()
}
$$('[data-feed]').forEach((b) => (b.onclick = () => { setFeed(b.dataset.feed); if (scrollY > innerHeight * 0.7) issue.scrollIntoView() }))

cover()
switcher('First Print')
await Promise.race([document.fonts.ready, wait(1500)])
render()
document.fonts.ready.then(geometry)
let rw = innerWidth
addEventListener('resize', () => {
  const cross = rw < 760 !== innerWidth < 760
  rw = innerWidth
  cross ? render() : geometry()
})
