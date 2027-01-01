import { escapeHtml, noteGradient, type NoteCard } from './note'

export const CARD_WIDTH = 1200
export const CARD_HEIGHT = 630

export function renderNoteCard(card: NoteCard, logoDataUri: string, avatarDataUri = '') {
  const initials = Array.from(card.author).slice(0, 2).join('').toUpperCase()
  const avatar = avatarDataUri
    ? `<img class="avatar" src="${escapeHtml(avatarDataUri)}" alt="" />`
    : `<div class="avatar initials">${escapeHtml(initials)}</div>`
  // All external assets are fetched and bounded by the Worker, then inlined.
  // The screenshot browser never navigates to note content or loads remote media.
  return `<!doctype html><html lang="en"><head><meta charset="utf-8" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; script-src 'unsafe-inline'" />
<style>
* { box-sizing: border-box; }
html,body { margin:0; width:1200px; height:630px; overflow:hidden; }
body { font-family:Arial,'Noto Sans','Noto Sans CJK JP',sans-serif; color:#fafafa; -webkit-font-smoothing:antialiased; }
.canvas { width:1200px; height:630px; padding:52px 70px; display:flex; align-items:center; background:${noteGradient(card.id)}; }
.card { width:100%; max-height:526px; padding:36px 42px 28px; border-radius:32px; background:rgba(12,10,19,.94); box-shadow:0 24px 64px rgba(0,0,0,.18),0 4px 16px rgba(0,0,0,.12); }
.header { display:flex; gap:18px; align-items:center; margin-bottom:28px; }
.avatar { width:72px; height:72px; flex-shrink:0; border-radius:50%; object-fit:cover; outline:1px solid rgba(255,255,255,.1); }
.initials { display:flex; align-items:center; justify-content:center; background:#34313d; color:#ddd; font-size:25px; font-weight:600; }
.identity { min-width:0; flex:1; }
.author { font-size:29px; font-weight:700; line-height:1.25; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.handle { margin-top:6px; font-size:20px; color:#aaa5b4; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
.date { align-self:flex-start; padding-top:8px; color:#aaa5b4; font-size:18px; font-variant-numeric:tabular-nums; white-space:nowrap; }
.text { margin:0; font-size:34px; line-height:1.38; letter-spacing:-.35px; overflow-wrap:anywhere; white-space:pre-wrap; display:-webkit-box; -webkit-box-orient:vertical; -webkit-line-clamp:5; overflow:hidden; max-height:235px; }
.text.medium { font-size:31px; line-height:1.4; max-height:217px; }
.text.long { font-size:28px; line-height:1.4; max-height:196px; }
.footer { display:flex; gap:16px; align-items:center; margin-top:28px; padding-top:20px; border-top:1px solid rgba(255,255,255,.12); min-height:52px; }
.labels { display:flex; align-items:center; gap:10px; flex:1; }
.badge { border-radius:10px; padding:7px 12px; font-size:17px; font-weight:500; background:rgba(255,255,255,.08); color:#d3cedd; }
.continue { font-size:17px; color:#aaa5b4; }
.brand { display:flex; align-items:center; gap:9px; opacity:.5; font-size:18px; color:#ddd8e4; white-space:nowrap; }
.brand img { width:30px; height:30px; border-radius:8px; }
</style></head><body><div class="canvas"><article class="card">
<header class="header">${avatar}<div class="identity"><div class="author" dir="auto">${escapeHtml(card.author)}</div><div class="handle" dir="auto">${escapeHtml(card.handle)}</div></div><time class="date">${escapeHtml(card.date)}</time></header>
<p class="text ${card.text.length > 300 ? 'long' : card.text.length > 180 ? 'medium' : ''}" dir="auto">${escapeHtml(card.text)}</p>
<footer class="footer"><div class="labels">${card.media.map((media) => `<span class="badge">${media}</span>`).join('')}<span class="continue" ${card.truncated ? '' : 'hidden'}>Continue reading</span></div><div class="brand"><img src="${escapeHtml(logoDataUri)}" alt="" />haloapp.fyi</div></footer>
</article></div><script>
// Pixel overflow can happen with wide glyphs or many short paragraphs even
// before the character budget. Check the actual layout before screenshotting.
const text=document.querySelector('.text');
if(text.scrollHeight>text.clientHeight+1){document.querySelector('.continue').hidden=false;}
</script></body></html>`
}
