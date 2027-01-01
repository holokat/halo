import { compareStrip } from './kit.js'
import { LOGOS, mark, paintLogo, currentLogo } from './logos.js'
compareStrip('index')
document.querySelector('#logos').innerHTML = Object.entries(LOGOS).map(([k, l]) => `<article class="card logo"><div class="inkcard art">${mark(k, 148)}</div>
  <div class="txt2"><h3>${l.name}</h3><p>${l.idea}</p><div class="uses"><span class="logo-tile xl">${mark(k, 46)}</span><span class="word">${mark(k, 30)}halo</span><span class="fav">${mark(k, 16)}</span></div>
  <button class="pill" data-pick-logo="${k}"><span class="off">Use this one</span><span class="yes">In use</span></button></div></article>`).join('')
paintLogo()
