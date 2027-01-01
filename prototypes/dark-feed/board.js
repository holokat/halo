// The optional board: one tile per person.
import { $, $$, el, esc, av, acts, ago, plain, rich, clip, img, ME } from './kit.js'

export function makeBoard(data, host, { onOpen }) {
  const at = {}
  let notes = []
  let cols = 0
  let ready = false
  const of = (pk) => notes.filter((n) => n.pubkey === pk).sort((a, b) => b.at - a.at)
  const people = () => [...new Set(notes.map((n) => n.pubkey))]
  function tile(pk) {
    const ns = of(pk)
    const n = ns[Math.min(at[pk] ?? 0, ns.length - 1)]
    const t = plain(n.text)
    const others = n.thread.filter((r) => r.pubkey !== pk && r.pubkey !== ME)
    const faces = [...new Set(others.map((r) => r.pubkey).reverse())].slice(0, 3)
    const last = others.at(-1)
    return `<article class="tile" data-tile="${pk}" data-id="${n.id}">
      <div class="hd">${av(data, pk, 40)}<button class="nm" ${pk === ME ? '' : `data-person="${pk}"`}><b>${esc(data.people[pk].name)}</b><span>${ago(n.at, data.now)}</span></button></div>
      ${ns.length > 1 ? `<div class="seg">${ns.map((x, i) => `<button data-seg="${i}" aria-pressed="${x === n}" aria-label="Note ${i + 1} of ${ns.length}"></button>`).join('')}</div>` : ''}
      ${t ? `<div class="words txt ${t.length < 90 ? 'big' : ''}">${t.length > 240 ? esc(clip(t, 220)) : rich(n.text)}</div>` : ''}
      ${n.imgs.length ? `<div class="ph">${img(n.imgs[0])}${n.imgs.length > 1 ? `<span>${n.imgs.length} photos</span>` : ''}</div>` : ''}
      ${last ? `<div class="talk"><span class="pile">${faces.map((k) => av(data, k, 26)).join('')}</span><span class="p">${esc(clip(plain(last.text), 84))}</span></div>` : ''}
      ${acts(n, ['reply', 'like', 'zap', 'save'])}</article>`
  }
  const want = () => Math.max(1, Math.floor((host.clientWidth + 14) / 294))
  function layout() {
    cols = want()
    const list = people()
    host.replaceChildren(...Array.from({ length: Math.min(cols, Math.max(1, list.length)) }, () => document.createElement('div')))
    const c = [...host.children]
    list.forEach((pk) => c.reduce((a, b) => (b.offsetHeight < a.offsetHeight - 4 ? b : a)).append(el(tile(pk))))
  }
  host.addEventListener('click', (e) => {
    const s = e.target.closest('[data-seg]')
    const t = e.target.closest('.tile')
    if (!t || e.target.closest('a')) return
    if (s) {
      at[t.dataset.tile] = +s.dataset.seg
      const x = el(tile(t.dataset.tile))
      x.classList.add('fade')
      t.replaceWith(x)
      return $(`[data-seg="${s.dataset.seg}"]`, x).focus({ preventScroll: true })
    }
    if (getSelection().isCollapsed) onOpen(data.byId.get(t.dataset.id))
  })
  new ResizeObserver(() => host.isConnected && host.clientWidth && ready && want() !== cols && layout()).observe(host)
  return (list) => {
    notes = list
    ready = true
    layout()
  }
}
