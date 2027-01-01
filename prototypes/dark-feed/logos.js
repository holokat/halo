// New marks for Halo, each one flat shape on a 64 grid, drawn in currentColor.
export const LOGOS = {
  spark: {
    name: 'Hi',
    idea: 'An h and an i sharing one stroke, so the mark says hi. The dot is also a head, which makes the letter a person.',
    svg: '<g fill="currentColor"><path d="M8 7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v17.500A19.500 19.500 0 0 1 56 40v17a3 3 0 0 1-3 3H43a3 3 0 0 1-3-3V41a8 8 0 0 0-16 0v16a3 3 0 0 1-3 3H11a3 3 0 0 1-3-3Z"/><circle cx="46" cy="11.500" r="7.500"/></g>'
  },
  signal: {
    name: 'Signal',
    idea: 'A lowercase h that sends itself out. The two arches are the same curve one step apart, like a note reaching the next relay.',
    svg: '<g fill="none" stroke="currentColor" stroke-width="10.500" transform="translate(1.500 0)"><path d="M11.250 4v56"/><path d="M11.250 40H17A12.250 12.250 0 0 1 29.250 52.250V60"/><path d="M11.250 21.500H17A30.750 30.750 0 0 1 47.750 52.250V60"/></g>'
  },
  notch: {
    name: 'Notch',
    idea: 'One solid tile with a curve taken out of the top and the bottom. It is already the shape of an app icon, so it never needs a box around it.',
    svg: '<path fill="currentColor" d="M18 4h2.500v9.500a11.500 11.500 0 0 0 23 0V4H46a14 14 0 0 1 14 14v28a14 14 0 0 1-14 14h-2.500v-9.500a11.500 11.500 0 0 0-23 0V60H18A14 14 0 0 1 4 46V18A14 14 0 0 1 18 4Z"/>'
  }
}
export const mark = (k, size = 24, cls = '') => `<svg class="mark ${cls}" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">${LOGOS[k].svg}</svg>`
export const LOGO_KEY = 'halo-ink-logo'
export const currentLogo = () => (LOGOS[localStorage.getItem(LOGO_KEY)] ? localStorage.getItem(LOGO_KEY) : 'spark')
export function setLogo(k) {
  localStorage.setItem(LOGO_KEY, k)
  paintLogo()
}
export function paintLogo() {
  const k = currentLogo()
  document.querySelectorAll('[data-logo]').forEach((x) => (x.innerHTML = mark(k, +x.dataset.logo)))
  document.querySelectorAll('[data-pick-logo]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.pickLogo === k))
  const ac = getComputedStyle(document.documentElement).getPropertyValue('--ac') || '#ff7a4d'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-12 -12 88 88" color="#140c08"><rect x="-12" y="-12" width="88" height="88" rx="22" fill="${ac.trim()}"/>${LOGOS[k].svg}</svg>`
  let l = document.querySelector('link[rel=icon]')
  if (!l) document.head.append((l = Object.assign(document.createElement('link'), { rel: 'icon' })))
  l.href = 'data:image/svg+xml,' + encodeURIComponent(svg)
}
