import { HALO_WORD } from '../../src/components/HaloMark/artwork'
import { CARD_HEIGHT, CARD_WIDTH } from './card'
import { escapeHtml } from './note'

const RINGS = 8
const INK = [18, 18, 18]
const CORAL = [255, 114, 87]

/** The same steps as the rings in the app: dark at the bottom, full colour under the halo. */
function ringColour(index: number) {
  const amount = Math.min(1, 0.12 + index * 0.146)
  return `rgb(${CORAL.map((part, place) => Math.round(part * amount + INK[place] * (1 - amount)))})`
}

/** What a shared invite link looks like: the person who sent it, in the halo. */
export function renderInviteCard(name: string, avatarDataUri = '') {
  const initials = Array.from(name).slice(0, 2).join('').toUpperCase()
  const rings = Array.from({ length: RINGS }, (_, index) => {
    const t = index / (RINGS - 1)
    const isHalo = index === RINGS - 1
    return `<circle cx="300" cy="${Math.round(650 - t * 430)}" r="${Math.round(200 - t * 62)}" fill="none" stroke-width="${Math.round(100 - t * 16)}" stroke="${isHalo ? '#f1f1ef' : ringColour(index)}"/>`
  }).join('')
  const { width, height, letters, ring } = HALO_WORD
  return `<!doctype html><html lang="en"><head><meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:" />
<style>
*{box-sizing:border-box}
html,body{margin:0;width:${CARD_WIDTH}px;height:${CARD_HEIGHT}px;overflow:hidden;background:#191919;color:#f1f1ef}
body{font-family:Inter,'Helvetica Neue',Arial,'Noto Sans','Noto Sans CJK JP',sans-serif;-webkit-font-smoothing:antialiased}
.art{position:absolute;inset:0 auto 0 0;width:600px;height:${CARD_HEIGHT}px;background:#121212}
.art svg{display:block}
.face{position:absolute;left:204px;top:124px;width:192px;height:192px;border-radius:50%;object-fit:cover}
.initials{display:flex;align-items:center;justify-content:center;background:#2a2a2a;font-size:72px;font-weight:700}
.words{position:absolute;inset:0 56px 0 660px;display:flex;flex-direction:column;justify-content:center}
.words svg{height:44px;width:auto;align-self:flex-start;margin-bottom:44px}
.words p{margin:0;font-size:68px;font-weight:700;line-height:1.06;letter-spacing:-.03em;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:5;overflow:hidden}
.long p{font-size:52px}
</style></head><body>
<div class="art"><svg width="600" height="${CARD_HEIGHT}" viewBox="0 0 600 ${CARD_HEIGHT}">${rings}</svg></div>
${avatarDataUri ? `<img class="face" src="${escapeHtml(avatarDataUri)}" alt="" />` : `<div class="face initials">${escapeHtml(initials)}</div>`}
<div class="words${name.length > 18 ? ' long' : ''}"><svg viewBox="0 0 ${width} ${height}"><path fill="currentColor" d="${letters}"/><circle cx="${ring.x}" cy="${ring.y}" r="${ring.radius}" fill="none" stroke="currentColor" stroke-width="${ring.weight}"/></svg>
<p><bdi>${escapeHtml(name)}</bdi> invited you to Halo</p></div>
</body></html>`
}
