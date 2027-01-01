// The people in the feed on a slowly turning globe. Lines are real replies; portraits are people who posted.
import { stage, face, clamp, reduced, ME } from './kit.js'
export function constellation(canvas, data, { onPick, onHover }) {
  const posters = [...new Set(data.notes.map((n) => n.pubkey))].filter((k) => k !== ME)
  const nodes = new Map()
  const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l) }
  posters.forEach((pk, i) => {
    const y = 1 - (2 * (i + 0.5)) / posters.length
    const r = Math.sqrt(1 - y * y)
    nodes.set(pk, { pk, p: [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r], main: true })
  })
  const edges = []
  const seen = new Set()
  data.notes.forEach((n) => n.thread.forEach((r, j) => {
    if (r.pubkey === n.pubkey || r.pubkey === ME || n.pubkey === ME) return
    if (!nodes.has(r.pubkey)) {
      const a = nodes.get(n.pubkey).p
      const s = parseInt(r.pubkey.slice(0, 6), 16)
      const t = [Math.sin(s), Math.cos(s * 1.7), Math.sin(s * 2.3)]
      nodes.set(r.pubkey, { pk: r.pubkey, p: norm(a.map((x, i) => x + t[i] * 0.46)), main: false })
    }
    const k = r.pubkey + n.pubkey
    if (seen.has(k)) return edges.find((e) => e.k === k).notes.add(n.id)
    seen.add(k)
    edges.push({ k, a: nodes.get(r.pubkey), b: nodes.get(n.pubkey), notes: new Set([n.id]), off: (j * 0.37) % 1 })
  }))
  edges.forEach((e) => {
    const m = e.a.p.map((x, i) => x + e.b.p[i])
    const far = Math.hypot(...e.a.p.map((x, i) => x - e.b.p[i]))
    e.m = norm(m).map((x) => x * (1 + far * 0.13))
  })
  const dust = Array.from({ length: 340 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 340; const r = Math.sqrt(1 - y * y); return [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r] })
  const list = [...nodes.values()]
  let ox = null, yaw = 0.4, pitch = 0.22, want = null, focus = null, hover = null, drag = null, lit = new Set(), last = 0, idle = 0
  const turn = ([x, y, z]) => {
    const X = x * Math.cos(yaw) + z * Math.sin(yaw)
    const Z = -x * Math.sin(yaw) + z * Math.cos(yaw)
    return [X, y * Math.cos(pitch) - Z * Math.sin(pitch), y * Math.sin(pitch) + Z * Math.cos(pitch)]
  }
  const next = stage(canvas, (c, w, h, t, col) => {
    const dt = Math.min(50, t - last)
    last = t
    if (want) {
      const f = reduced ? 1 : 1 - Math.exp(-dt / 240)
      yaw += (((want[0] - yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * f
      pitch += (want[1] - pitch) * f
    } else if (!drag && !hover) {
      idle = Math.min(1, idle + dt / 900)
      yaw += dt * 0.00011 * idle
    } else idle = 0
    // On a wide card the words sit on the left, so the globe moves right and takes the full height.
    const wide = w >= 560 || (w >= 350 && w / h >= 1.55)
    const R = wide ? Math.min(w * 0.31, (h - 40) * 0.41) : Math.min(w * 0.35, (h - 150) * (focus ? 0.62 : 0.43))
    const tx = wide ? w - Math.max(R * 1.25, w * 0.33) : w / 2
    ox = ox === null || reduced ? tx : ox + (tx - ox) * (1 - Math.exp(-dt / 160))
    const cx = ox, cy = wide ? h / 2 : 52 + (h - 52 - 84) / 2
    const at = (v) => { const [x, y, z] = turn(v); const s = 3.4 / (3.4 - z); return [cx + x * R * s, cy - y * R * s, z, s] }
    const g = c.createRadialGradient(cx - R * 0.3, cy - R * 0.5, 0, cx, cy, R * 1.25)
    g.addColorStop(0, `rgba(${col.fg},.07)`)
    g.addColorStop(1, `rgba(${col.fg},0)`)
    c.fillStyle = g
    c.beginPath(); c.arc(cx, cy, R * 1.25, 0, 7); c.fill()
    c.strokeStyle = `rgba(${col.fg},.13)`
    c.lineWidth = 1
    c.beginPath(); c.arc(cx, cy, R * 1.045, 0, 7); c.stroke()
    dust.forEach((d) => {
      const [x, y, z] = at(d)
      c.fillStyle = `rgba(${col.fg},${0.07 + Math.max(0, z) * 0.34})`
      c.fillRect(x, y, 1.4, 1.4)
    })
    const some = lit.size > 0
    edges.forEach((e) => {
      const on = focus?.note ? e.notes.has(focus.note) : lit.has(e)
      const [A, M, B] = [at(e.a.p), at(e.m), at(e.b.p)]
      const z = (A[2] + B[2]) / 2
      const al = on ? 0.35 + Math.max(0, z + 0.4) * 0.5 : (some ? 0.05 : 0.1 + Math.max(0, z + 0.3) * 0.2)
      c.strokeStyle = on ? `rgba(${col.ac},${al})` : `rgba(${col.fg},${al})`
      c.lineWidth = on ? 1.5 : 1
      c.beginPath(); c.moveTo(A[0], A[1]); c.quadraticCurveTo(2 * M[0] - (A[0] + B[0]) / 2, 2 * M[1] - (A[1] + B[1]) / 2, B[0], B[1]); c.stroke()
      if (z < -0.35 || (some && !on)) return
      const u = (t * 0.00016 * (on ? 1.6 : 1) + e.off) % 1
      const q = [0, 1].map((i) => (1 - u) ** 2 * A[i] + 2 * u * (1 - u) * (2 * M[i] - (A[i] + B[i]) / 2) + u * u * B[i])
      c.fillStyle = `rgba(${col.ac},${Math.sin(u * Math.PI) * (on ? 1 : 0.75)})`
      c.beginPath(); c.arc(q[0], q[1], on ? 2.4 : 1.7, 0, 7); c.fill()
    })
    const who = focus?.set
    list.forEach((n) => {
      const [x, y, z, s] = at(n.p)
      const k = (z + 1) / 2
      const star = focus?.pk === n.pk || hover === n
      const inn = !who || who.has(n.pk)
      n.r = (n.main ? 11.5 : 4.6) * s * (0.62 + k * 0.5) * (star ? 1.5 : who && inn ? 1.25 : 1)
      if (who && inn && !n.main) n.r = Math.max(n.r, 9 * s)
      Object.assign(n, { x, y, z, al: (0.16 + k * 0.84) * (inn || star ? 1 : 0.22) })
    })
    list.sort((a, b) => a.z - b.z)
    list.forEach((n) => {
      const star = focus?.pk === n.pk || hover === n
      c.globalAlpha = n.al
      if (star) { c.strokeStyle = `rgb(${col.ac})`; c.lineWidth = 2; c.beginPath(); c.arc(n.x, n.y, n.r + 4 + (reduced ? 0 : Math.sin(t * 0.004) * 1.2), 0, 7); c.stroke() }
      c.drawImage(face(data, n.pk, next), n.x - n.r, n.y - n.r, n.r * 2, n.r * 2)
      c.globalAlpha = 1
    })
    const tag = hover || (focus && nodes.get(focus.pk))
    if (tag) {
      const s = data.people[tag.pk].name
      c.font = '600 13px Geist, sans-serif'
      const tw = c.measureText(s).width + 20
      const tx = clamp(tag.x - tw / 2, 8, w - tw - 8)
      const ty = tag.y + tag.r + 10
      c.fillStyle = `rgb(${col.ac})`
      c.beginPath(); c.roundRect(tx, ty, tw, 26, 13); c.fill()
      c.fillStyle = '#0b0b0c'; c.textBaseline = 'middle'
      c.fillText(s, tx + 10, ty + 13.5)
    }
  })
  const hit = (e) => {
    const r = canvas.getBoundingClientRect()
    const [x, y] = [e.clientX - r.left, e.clientY - r.top]
    return [...list].reverse().find((n) => n.z > -0.25 && Math.hypot(n.x - x, n.y - y) < Math.max(12, n.r + 3)) || null
  }
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw, pitch, moved: false }; canvas.setPointerCapture(e.pointerId) })
  canvas.addEventListener('pointermove', (e) => {
    if (drag) {
      if (Math.abs(e.clientX - drag.x) > 4) (drag.moved = true, want = null)
      if (drag.moved) { yaw = drag.yaw + (e.clientX - drag.x) * 0.008; pitch = clamp(drag.pitch + (e.clientY - drag.y) * 0.006, -1.1, 1.1) }
    } else {
      const n = hit(e)
      if (n !== hover) { hover = n; canvas.style.cursor = n ? 'pointer' : 'grab'; onHover?.(n?.pk) }
    }
    next()
  })
  canvas.addEventListener('pointerleave', () => ((hover = null), next()))
  canvas.addEventListener('pointerup', (e) => { const d = drag; drag = null; if (d && !d.moved) { const n = hit(e); if (n) onPick(n.pk) } })
  canvas.addEventListener('pointercancel', () => (drag = null))
  return {
    people: list.length,
    focus({ pk, note } = {}) {
      if (!pk || !nodes.has(pk)) { focus = want = null; lit = new Set(); return next() }
      lit = new Set(edges.filter((e) => (note ? e.notes.has(note) : e.a.pk === pk || e.b.pk === pk)))
      focus = { pk, note, set: new Set([pk, ...[...lit].flatMap((e) => [e.a.pk, e.b.pk])]) }
      const [x, y, z] = nodes.get(pk).p
      want = [Math.atan2(-x, z), clamp(Math.atan2(y, Math.hypot(x, z)), -1.1, 1.1)]
      next()
    }
  }
}
