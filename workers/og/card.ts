import { HALO_WORD } from '../../src/components/HaloMark/artwork'
import { escapeHtml, type NoteCard } from './note'

export const CARD_WIDTH = 1200
export const CARD_HEIGHT = 630

const RINGS = 8

/** The rings rise from the corner in the author's own colour, and the last one is their halo. */
function renderRings(hue: number) {
  return Array.from({ length: RINGS }, (_, index) => {
    const t = index / (RINGS - 1)
    const amount = Math.round(100 * Math.min(1, 0.14 + index * 0.123))
    return `<circle cx="230" cy="${Math.round(690 - t * 450)}" r="${Math.round(184 - t * 32)}" fill="none" stroke-width="${Math.round(92 - t * 46)}" stroke="color-mix(in srgb, hsl(${hue} 92% 66%) ${amount}%, #191919)"/>`
  }).join('')
}

/** Few words are set large, like a poster, and more words step down to stay readable. */
function sizeOf(length: number, hasPhoto: boolean) {
  const steps = hasPhoto
    ? [
        [36, 66],
        [80, 54],
        [150, 43],
        [260, 34]
      ]
    : [
        [40, 82],
        [90, 64],
        [170, 50],
        [290, 40]
      ]
  return steps.find(([limit]) => length <= limit)?.[1] ?? (hasPhoto ? 29 : 33)
}

/** What a shared note looks like: its words, and whoever said them in their halo. */
export function renderNoteCard(card: NoteCard, avatarDataUri = '', photoDataUri = '') {
  const initials = Array.from(card.author).slice(0, 2).join('').toUpperCase()
  const avatar = avatarDataUri
    ? `<img class="face" src="${escapeHtml(avatarDataUri)}" alt="" />`
    : `<div class="face initials">${escapeHtml(initials)}</div>`
  // A photo without words speaks for itself.
  const text = photoDataUri && card.text === 'Image note' ? `A photo by ${card.author}` : card.text
  const length = Array.from(text).length
  const size = sizeOf(length, !!photoDataUri)
  const room = photoDataUri ? 400 : 390
  const lines = Math.floor(room / (size * (size > 45 ? 1.12 : 1.3)))
  const { width, height, letters, ring } = HALO_WORD
  // All external assets are fetched and bounded by the Worker, then inlined.
  // The screenshot browser never navigates to note content or loads remote media.
  return `<!doctype html><html lang="en"><head><meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'unsafe-inline'" />
<style>
*{box-sizing:border-box}
html,body{margin:0;width:${CARD_WIDTH}px;height:${CARD_HEIGHT}px;overflow:hidden;background:#191919;color:#f4f4f2}
body{--them:hsl(${card.hue} 92% 66%);font-family:Inter,'Helvetica Neue',Arial,'Noto Sans','Noto Sans CJK JP',sans-serif;-webkit-font-smoothing:antialiased}
.art{position:absolute;inset:0 0 0 auto;width:460px;height:${CARD_HEIGHT}px}
.art svg{display:block}
.art .face{position:absolute;left:101px;top:111px;width:258px;height:258px}
.photo{position:absolute;inset:0 0 0 auto;width:560px;height:${CARD_HEIGHT}px;object-fit:cover}
.face{flex:none;border-radius:50%;object-fit:cover}
.initials{display:flex;align-items:center;justify-content:center;background:#191919;color:var(--them);font-size:84px;font-weight:700}
.words{position:absolute;inset:0 auto 0 64px;width:${photoDataUri ? 530 : 660}px;padding:56px 0 54px;display:flex;flex-direction:column}
.text{margin:0;font-size:${size}px;font-weight:${size > 45 ? 700 : 500};line-height:${size > 45 ? 1.12 : 1.3};letter-spacing:${size > 45 ? '-.03em' : '-.012em'};text-wrap:pretty;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${lines};overflow:hidden}
.continue{margin-top:14px;font-size:27px;font-weight:600;color:var(--them)}
.by{display:flex;align-items:center;gap:18px;margin-top:auto;padding-top:26px}
.by .face{width:72px;height:72px;border:7px solid var(--them);font-size:22px}
.by>div:not(.face){min-width:0;flex:1}
.author{font-size:32px;font-weight:700;line-height:1.25;letter-spacing:-.02em;color:var(--them);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.by svg{flex:none;height:40px;width:auto}
</style></head><body>
${photoDataUri ? `<img class="photo" src="${escapeHtml(photoDataUri)}" alt="" />` : `<div class="art"><svg width="460" height="${CARD_HEIGHT}" viewBox="0 0 460 ${CARD_HEIGHT}">${renderRings(card.hue)}</svg>${avatar}</div>`}
<div class="words"><p class="text" dir="auto">${escapeHtml(text)}</p>
<span class="continue" ${card.truncated ? '' : 'hidden'}>Continue reading</span>
<footer class="by">${photoDataUri ? avatar : ''}<div><div class="author" dir="auto">${escapeHtml(card.author)}</div></div><svg viewBox="0 0 ${width} ${height}" style="overflow:visible"><path fill="currentColor" d="${letters}"/><circle cx="${ring.x}" cy="${ring.y}" r="${ring.radius}" fill="none" stroke="currentColor" stroke-width="${ring.weight}"/></svg></footer></div>
<script>
// Pixel overflow can happen with wide glyphs or many short paragraphs even
// before the character budget. Check the actual layout before screenshotting.
const text=document.querySelector('.text');
if(text.scrollHeight>text.clientHeight+${Math.ceil(size * 0.25)}){document.querySelector('.continue').hidden=false;}
</script></body></html>`
}
