// Two days of notes as a skyline. Each tower is one note: placed by hour, as tall as its conversation, one light per reply.
import { stage, face, clamp, reduced, ME } from './kit.js'
export function skyline(canvas, data, { onPick, onHover }) {
  const SPAN = 48 * 3600
  const W = 11
  let towers = []
  const build = () => {
    const lanes = [-9, -9, -9]
    const Z = [0.95, 0, -0.95]
    towers = [...data.notes].sort((a, b) => a.at - b.at).map((n, i) => {
      const x = (1 - clamp((data.now - n.at) / SPAN, 0, 1)) * W - W / 2
      let l = lanes.findIndex((v) => x - v > 0.5)
      if (l < 0) l = lanes.indexOf(Math.min(...lanes))
      const px = Math.max(x, lanes[l] + 0.44)
      lanes[l] = px
      const v = n.replies * 3 + n.cheers + n.reposts * 2 + n.sats / 200
      const old = towers.find((t) => t.n === n)
      return { n, x: px, z: Z[l], h: 0.2 + Math.min(1.95, Math.log2(1 + v) ** 1.35 * 0.135), born: old ? old.born : null, i, lights: Array.from({ length: Math.min(20, n.replies) }, (_, k) => [Math.sin(k * 12.9) * 0.13, ((k * 0.618) % 1), Math.cos(k * 7.3) * 0.13]) }
    })
  }
  build()
  let hover = null, focus = null, mx = 0, my = 0, vx = 0, vy = 0, t0 = null
  const D = 0.18
  const next = stage(canvas, (c, w, h, t, col) => {
    t0 ??= t
    vx += (mx - vx) * 0.06
    vy += (my - vy) * 0.06
    const yaw = -0.2 + vx * 0.1 + (reduced ? 0 : Math.sin(t * 0.00018) * 0.03)
    const pit = 0.4 + vy * 0.07
    const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pit), Math.sin(pit)]
    const f = w < 640 ? w * 1.36 : Math.min(w * 1.36, h * 4)
    const at = (x, y, z) => {
      const X = x * cy + z * sy
      const Zr = -x * sy + z * cy
      const Y = y * cp - Zr * sp
      const Zz = y * sp + Zr * cp
      const s = f / (17 - Zz)
      return [w * 0.487 + X * s, h * (w < 640 ? 0.78 : 0.695) - Y * s, Zz, s]
    }
    const line = (a, b, st, lw = 1) => { c.strokeStyle = st; c.lineWidth = lw; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke() }
    c.font = '500 12px "Geist Mono", monospace'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    // Lines fall on real clock hours: midnight, six, noon, six.
    const off = new Date().getTimezoneOffset() * 60
    const step = w > 640 ? 6 : 12
    for (let T = Math.ceil((data.now - SPAN - off) / (step * 3600)) * step * 3600 + off; T <= data.now; T += step * 3600) {
      const x = (1 - (data.now - T) / SPAN) * W - W / 2
      line(at(x, 0, -1.6), at(x, 0, 1.6), `rgba(${col.fg},.1)`)
      const p = at(x, 0, 2.05)
      const d = new Date(T * 1000)
      c.fillStyle = `rgba(${col.fg},.66)`
      if (data.now - T > 5400) c.fillText(d.getHours() === 0 ? d.toLocaleDateString('en-GB', { weekday: 'short' }) : d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), p[0], p[1])
    }
    const nowAt = at(W / 2, 0, 2.05)
    line(at(W / 2, 0, -1.6), at(W / 2, 0, 1.6), `rgba(${col.ac},.6)`)
    c.fillStyle = `rgb(${col.ac})`
    c.fillText('Now', nowAt[0] - 6, nowAt[1])
    for (const z of [-1.6, -0.48, 0.48, 1.6]) line(at(-W / 2, 0, z), at(W / 2, 0, z), `rgba(${col.fg},.09)`)
    towers.forEach((b) => (b.d = at(b.x, 0, b.z)[2]))
    const order = [...towers].sort((a, b) => a.d - b.d)
    order.forEach((b) => {
      b.born ??= t0 + 200 + b.i * 26
      const g = reduced ? 1 : clamp((t - b.born) / 800, 0, 1)
      const H = b.h * (1 - (1 - g) ** 4) + 0.001
      const on = hover === b || focus === b.n.id
      const some = !!(hover || focus)
      const P = [[-D, -D], [D, -D], [D, D], [-D, D]].map(([x, z]) => [at(b.x + x, 0, b.z + z), at(b.x + x, H, b.z + z)])
      const face4 = (pts, fill) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fillStyle = fill; c.fill() }
      const quad = (i, j) => [P[i][0], P[j][0], P[j][1], P[i][1]]
      const base = on ? 0.32 : 0.07
      ;[[0, 1], [1, 2], [2, 3], [3, 0]].forEach(([i, j]) => face4(quad(i, j), `rgba(${col.bg},.62)`))
      face4(quad(3, 2), `rgba(${col.ac},${base})`)
      face4(quad(2, 1), `rgba(${col.ac},${base * 0.55})`)
      face4(quad(0, 3), `rgba(${col.ac},${base * 0.55})`)
      face4(P.map((p) => p[1]), `rgba(${col.ac},${on ? 0.5 : 0.16})`)
      const hot = b.n.replies >= 3
      const st = on ? `rgb(${col.ac})` : hot ? `rgba(${col.ac},${some ? 0.34 : 0.7})` : `rgba(${col.fg},${some ? 0.16 : 0.32})`
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; line(P[i][1], P[j][1], st, on ? 1.8 : 1.1); line(P[i][0], P[i][1], st, on ? 1.8 : 1.1); line(P[i][0], P[j][0], st, 1) }
      b.lights.forEach(([lx, ly, lz], k) => {
        const p = at(b.x + lx, (((ly + (reduced ? 0 : t * 0.00003 * (1 + (k % 3)))) % 1) * 0.86 + 0.07) * H, b.z + lz)
        c.fillStyle = `rgba(${col.ac},${(0.45 + 0.55 * Math.sin(t * 0.002 + k * 2)) * (some && !on ? 0.35 : 1)})`
        c.beginPath(); c.arc(p[0], p[1], 1.6, 0, 7); c.fill()
      })
      const top = at(b.x, H, b.z)
      const r = clamp(top[3] * 0.135, 6, 13) * (on ? 1.45 : 1)
      Object.assign(b, { px: top[0], py: top[1] - r - 5, r, foot: at(b.x, 0, b.z)[1], wide: Math.abs(P[1][0][0] - P[3][0][0]) / 2 + 3 })
      c.globalAlpha = g * (some && !on ? 0.5 : 1)
      c.drawImage(face(data, b.n.pubkey, next), b.px - r, b.py - r, r * 2, r * 2)
      if (on) { c.strokeStyle = `rgb(${col.ac})`; c.lineWidth = 2; c.beginPath(); c.arc(b.px, b.py, r + 3, 0, 7); c.stroke() }
      c.globalAlpha = 1
    })
    c.textAlign = 'left'
  })
  const hit = (e) => {
    const r = canvas.getBoundingClientRect()
    const [x, y] = [e.clientX - r.left, e.clientY - r.top]
    return [...towers].sort((a, b) => b.d - a.d).find((b) => Math.hypot(b.px - x, b.py - y) < b.r + 4 || (Math.abs(b.px - x) < b.wide && y > b.py && y < b.foot + 8)) || null
  }
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect()
    mx = ((e.clientX - r.left) / r.width) * 2 - 1
    my = ((e.clientY - r.top) / r.height) * 2 - 1
    const b = hit(e)
    if (b !== hover) { hover = b; canvas.style.cursor = b ? 'pointer' : ''; }
    onHover?.(b?.n, b && r.left + b.px, b && r.top + b.py - b.r)
    next()
  })
  canvas.addEventListener('pointerleave', () => { hover = null; mx = my = 0; onHover?.(null); next() })
  canvas.addEventListener('click', (e) => { const b = hit(e); if (b) onPick(b.n) })
  return { focus: (id) => ((focus = id), next()), rebuild: () => (build(), next()) }
}
