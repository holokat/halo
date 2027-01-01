// The picture behind Cinema. A photograph is sharp inside its pane and seen through ribbed glass
// everywhere else. Panes, crops and the glass itself animate, so a photo can step forward out of a
// note, fill the room, or step back into a frame while people talk.

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`
const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uA, uB;
uniform vec4 uRectA, uRectB, uCropA, uCropB, uBackA, uBackB;
uniform vec2 uGrey;               // how far the glass drains the colour from each picture
uniform vec4 uToneA, uToneB;      // glass exposure, foot exposure, has image, image height in px
uniform vec2 uRes, uLook;
uniform vec4 uWave;               // x, y, radius, strength
uniform float uCut, uDir, uGlass, uRib, uTime, uFoot, uPx;
out vec4 o;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

vec3 look(sampler2D t, vec4 rect, vec4 crop, vec4 back, vec4 tone, float grey, vec2 p, float glass){
  if (tone.z < .5) return vec3(.035);
  bool inside = rect.z > 1. && p.x >= rect.x && p.y >= rect.y && p.x < rect.x + rect.z && p.y < rect.y + rect.w;
  float g = inside ? glass : 1.;
  float id = floor(p.x / uRib), f = p.x / uRib - id - .5;
  // Each rib is a tall lens: it gathers a wide slice of the picture into a narrow strip.
  float bend = f * abs(f) * 2.;
  vec2 q = vec2((id + .5 + mix(f, bend * 7., g)) * uRib + uLook.x * 26. * g, p.y + uLook.y * 12. * g);
  vec2 uv, px;
  if (inside) { uv = mix(crop.xy, crop.zw, (q - rect.xy) / rect.zw); px = (crop.zw - crop.xy) / rect.zw; }
  else        { uv = mix(back.xy, back.zw, q / uRes);                px = (back.zw - back.xy) / uRes; }
  vec3 c;
  if (g < .01) c = texture(t, uv).rgb;
  else {
    float r = g * 17. * uPx, lod = max(0., log2(r * px.y * tone.w * .5));
    c = vec3(0.); float j = hash(p) - .5;
    for (int i = 0; i < 9; i++) {
      float k = (float(i) - 4. + j) / 4.;
      c += textureLod(t, uv + vec2(sin(k * 7.) * .35, k) * r * px, lod).rgb;
    }
    c /= 9.;
    c *= 1. - g * .42 * pow(abs(f) * 2., 7.);
    c += (c * .5 + .018) * g * smoothstep(.055, .0, abs(f + .36));
    c = mix(c, vec3(dot(c, vec3(.3, .59, .11))), g * grey);
    c *= mix(1., tone.x, g);
  }
  // Words sit at the foot of the picture, so it is exposed down there to suit them.
  // The middle stays bright longest, since the words are down the two sides.
  float y = p.y / uRes.y, x = p.x / uRes.x;
  float side = uRes.x < uRes.y ? 1. : max(smoothstep(.62, .36, x), smoothstep(.46, .80, x));
  float foot = max(smoothstep(.44, .9, y), side * smoothstep(.06, .60, y)) * uFoot;
  if (inside && rect.z < uRes.x - 1.) foot = 0.;   // nothing is written on a framed photo, so leave it alone
  c *= mix(1., inside ? mix(tone.y, 1., g * .55) : mix(tone.y, 1., .55), foot);
  if (!inside || rect.z >= uRes.x - 1.) c *= mix(1., .55, smoothstep(.14, .0, y) * uFoot);
  // Hold back highlights behind the words, the way film rolls off instead of clipping.
  float cap = mix(1.6, .4, inside ? max(foot, g) : 1.), top = max(c.r, max(c.g, c.b));
  c *= top > cap * .6 ? (cap * .6 + cap * .4 * (1. - exp(-(top - cap * .6) / (cap * .4)))) / top : 1.;
  return c;
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 d = p - uWave.xy; float dist = length(d);
  float ring = exp(-pow((dist - uWave.z) / (70. * uPx), 2.)) * uWave.w;
  p += d / max(dist, 1.) * ring * 26. * uPx;
  // A cut is a band of glass that crosses the room. The next picture is behind it.
  float x = uDir > 0. ? p.x / uRes.x : 1. - p.x / uRes.x;
  float s = clamp(uCut * 1.9 - (1. - x) * .9, 0., 1.);
  float over = uCut > 0. && uCut < 1. ? sin(s * 3.14159) : 0.;
  float g = clamp(max(uGlass, over * 1.15), 0., 1.);
  vec3 c = s < .5 && uCut < 1. ? look(uA, uRectA, uCropA, uBackA, uToneA, uGrey.x, p, g) : look(uB, uRectB, uCropB, uBackB, uToneB, uGrey.y, p, g);
  c += c * ring * .9;
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .022;
  o = vec4(c, 1.);
}`

type TPicture = {
  w: number
  h: number
  tex: WebGLTexture | null
  glass: number
  foot: number
  flat?: boolean
}
export type TBox = { x: number; y: number; w: number; h: number }
export type TStageMode = 'fill' | 'frame' | 'none'
type TLayer = {
  im: TPicture
  rect: number[]
  crop: number[]
  rect1: number[]
  crop1: number[]
  mode: TStageMode
}

const EMPTY: TPicture = { w: 1, h: 1, tex: null, glass: 0.4, foot: 1 }
const MAX_SIDE = 4096
const GREY = 0.3
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

/** The photo's pixels, if its server lets another site read them. */
async function readPixels(src: string): Promise<HTMLCanvasElement> {
  const limit = (source: HTMLImageElement | ImageBitmap, w: number, h: number) => {
    const scale = Math.min(1, MAX_SIDE / Math.max(w, h))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(w * scale))
    canvas.height = Math.max(1, Math.round(h * scale))
    canvas
      .getContext('2d', { willReadFrequently: true })
      ?.drawImage(source, 0, 0, canvas.width, canvas.height)
    return canvas
  }
  try {
    const im = new Image()
    im.crossOrigin = 'anonymous'
    im.src = src
    await im.decode()
    return limit(im, im.naturalWidth, im.naturalHeight)
  } catch {
    // The browser may be holding a copy it fetched without permission to read; ask again.
    const response = await fetch(src, { mode: 'cors', cache: 'reload', credentials: 'omit' })
    if (!response.ok) throw new Error('unreadable')
    const bitmap = await createImageBitmap(await response.blob())
    const canvas = limit(bitmap, bitmap.width, bitmap.height)
    bitmap.close()
    return canvas
  }
}

/**
 * Drawings, charts and screenshots repeat the same colour from one pixel to the next;
 * photographs almost never do. Reads a few rows across the picture to tell them apart.
 */
function isDrawn(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context || canvas.width < 2) return false
  let same = 0
  let total = 0
  for (let row = 1; row <= 16; row++) {
    const y = Math.min(canvas.height - 1, Math.floor((canvas.height * row) / 17))
    const d = context.getImageData(0, y, canvas.width, 1).data
    for (let i = 4; i < d.length; i += 4) {
      total++
      if (d[i] === d[i - 4] && d[i + 1] === d[i - 3] && d[i + 2] === d[i - 2]) same++
    }
  }
  return same / total > 0.6
}

export type TStage = NonNullable<ReturnType<typeof makeStage>>

export function makeStage(
  host: HTMLElement,
  boxFor: (mode: TStageMode) => TBox,
  onPane: (pane: TBox, full: boolean) => void
) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    powerPreference: 'high-performance'
  })
  if (!gl) return null
  const program = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG]
  ] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  host.append(canvas)
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'a')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
  const places = new Map<string, WebGLUniformLocation | null>()
  const at = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name))
    return places.get(name)!
  }
  gl.uniform1i(at('uA'), 0)
  gl.uniform1i(at('uB'), 1)

  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const cache = new Map<string, Promise<TPicture>>()
  const small = document.createElement('canvas')
  small.width = small.height = 24
  const meter = small.getContext('2d', { willReadFrequently: true })!
  let gone = false

  function picture(src: string): Promise<TPicture> {
    const known = cache.get(src)
    if (known) return known
    const job = (async () => {
      const im = await readPixels(src)
      if (gone) return EMPTY
      const tex = gl!.createTexture()
      gl!.activeTexture(gl!.TEXTURE2)
      gl!.bindTexture(gl!.TEXTURE_2D, tex)
      gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, im)
      gl!.generateMipmap(gl!.TEXTURE_2D)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR_MIPMAP_LINEAR)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_S, gl!.MIRRORED_REPEAT)
      gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_WRAP_T, gl!.MIRRORED_REPEAT)
      // Meter the picture, then expose it so white words stay readable on any photo.
      meter.clearRect(0, 0, 24, 24)
      meter.drawImage(im, 0, 0, 24, 24)
      const d = meter.getImageData(0, 0, 24, 24).data
      const lum: number[] = []
      for (let i = 0; i < d.length; i += 4) {
        lum.push((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255)
      }
      // Screenshots and drawings are mostly one flat tone. They get a frame, so nothing is written over them.
      const bins = new Map<number, number>()
      lum.forEach((v) => bins.set(Math.round(v * 24), (bins.get(Math.round(v * 24)) ?? 0) + 1))
      const flat = Math.max(...bins.values()) / lum.length > 0.55 || isDrawn(im)
      const bright = (list: number[]) =>
        [...list].sort((a, b) => a - b)[Math.floor(list.length * 0.85)]
      return {
        w: im.width,
        h: im.height,
        tex,
        glass: clamp(0.21 / Math.max(0.05, bright(lum)), 0.2, 0.62),
        foot: clamp(0.2 / Math.max(0.05, bright(lum.slice(24 * 12))), 0.14, 0.9),
        flat
      }
    })().catch(() => EMPTY)
    cache.set(src, job)
    if (cache.size > 16) {
      const [key, old] = cache.entries().next().value!
      cache.delete(key)
      void old.then((o) => o.tex && o !== A.im && o !== B.im && gl!.deleteTexture(o.tex))
    }
    return job
  }

  let W = 1
  let H = 1
  let px = 1
  let dirty = true
  const cover = (im: TPicture, zoom = 1) => {
    const s = Math.max(W / im.w, H / im.h) * zoom
    const u = W / s / im.w / 2
    const v = H / s / im.h / 2
    return [0.5 - u, 0.5 - v, 0.5 + u, 0.5 + v]
  }
  // Where the sharp pane goes: the whole room when the picture can take it, otherwise a frame.
  function place(im: TPicture, mode: TStageMode) {
    const b = boxFor(mode)
    const box = { x: b.x * px, y: b.y * px, w: b.w * px, h: b.h * px }
    if (!im.tex || mode === 'none') {
      return {
        rect: [box.x + box.w / 2, box.y + box.h / 2, 0, 0],
        crop: [0.45, 0.45, 0.55, 0.55]
      }
    }
    const ar = im.w / im.h
    if (mode === 'fill') {
      const keep = Math.min(ar, W / H) / Math.max(ar, W / H)
      if (keep >= 0.7 && !im.flat) {
        const c = cover(im)
        if (ar < W / H) {
          const up = Math.min(c[1], 0.06)
          c[1] -= up
          c[3] -= up
        }
        return { rect: [0, 0, W, H], crop: c }
      }
    }
    const s = Math.min(box.w / im.w, box.h / im.h, im.w < 300 ? 2 * px : 99)
    const w = im.w * s
    const h = im.h * s
    return {
      rect: [box.x + (box.w - w) / 2, box.y + (box.h - h) / 2, w, h],
      crop: [0, 0, 1, 1]
    }
  }
  const layer = (): TLayer => ({
    im: EMPTY,
    rect: [0, 0, 0, 0],
    crop: [0, 0, 1, 1],
    rect1: [0, 0, 0, 0],
    crop1: [0, 0, 1, 1],
    mode: 'fill'
  })
  let A = layer()
  let B = layer()
  let cut = 1
  let dir = 1
  let glass = 0
  let glass1 = 0
  let foot = 1
  let foot1 = 1
  let born = 0
  const look = [0, 0]
  const look1 = [0, 0]
  const wave = { x: 0, y: 0, t: 9, k: 0 }

  function aim(now?: boolean) {
    const { rect, crop } = place(B.im, B.mode)
    B.rect1 = rect
    B.crop1 = crop
    if (now) {
      B.rect = [...rect]
      B.crop = [...crop]
    }
    dirty = true
    onPane({ x: rect[0] / px, y: rect[1] / px, w: rect[2] / px, h: rect[3] / px }, rect[2] >= W - 1)
  }
  const observer = new ResizeObserver(() => {
    const r = host.getBoundingClientRect()
    px = Math.min(devicePixelRatio || 1, r.width > 1800 ? 1.25 : 1.75)
    const w = Math.max(1, Math.round(r.width * px))
    const h = Math.max(1, Math.round(r.height * px))
    if (w === W && h === H) return
    W = canvas.width = w
    H = canvas.height = h
    aim(true)
  })
  const first = host.getBoundingClientRect()
  px = Math.min(devicePixelRatio || 1, first.width > 1800 ? 1.25 : 1.75)
  W = canvas.width = Math.max(1, Math.round(first.width * px))
  H = canvas.height = Math.max(1, Math.round(first.height * px))
  observer.observe(host)

  const near = (a: number[], b: number[], k: number) => {
    let far = 0
    for (let i = 0; i < a.length; i++) {
      a[i] += (b[i] - a[i]) * k
      far = Math.max(far, Math.abs(b[i] - a[i]))
    }
    return far
  }
  const tone = (l: TLayer) => [l.im.glass, l.im.foot, l.im.tex ? 1 : 0, l.im.h]
  let last = 0
  let handle = 0
  function frame(t: number) {
    handle = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (t - last) / 1000)
    last = t
    if (document.hidden) return
    let live = dirty
    dirty = false
    if (cut < 1) {
      cut = Math.min(1, cut + dt / (calm ? 0.01 : 0.95))
      live = true
    }
    const k = calm ? 1 : 1 - Math.exp(-dt * 7)
    if (near(B.rect, B.rect1, k) > 0.3) live = true
    if (near(B.crop, B.crop1, k) > 0.0004) live = true
    if (Math.abs(glass1 - glass) > 0.002) {
      glass += (glass1 - glass) * k
      live = true
    }
    if (Math.abs(foot1 - foot) > 0.002) {
      foot += (foot1 - foot) * k
      live = true
    }
    if (!calm && near(look, look1, 1 - Math.exp(-dt * 3)) > 0.002) live = true
    if (wave.t < 1.4) {
      wave.t += dt
      live = true
    }
    const drift = calm ? 0 : Math.min(1, (t - born) / 14000)
    if (drift < 1 && !calm) live = true
    if (!live) return
    const ease = cut < 0.5 ? 2 * cut * cut : 1 - (2 - 2 * cut) ** 2 / 2
    const z = 0.02 * (1 - (1 - drift) ** 2)
    const slow =
      B.rect[2] >= W - 1 ? [B.crop[0] + z, B.crop[1] + z, B.crop[2] - z, B.crop[3] - z] : B.crop
    gl!.viewport(0, 0, W, H)
    gl!.activeTexture(gl!.TEXTURE0)
    gl!.bindTexture(gl!.TEXTURE_2D, A.im.tex)
    gl!.activeTexture(gl!.TEXTURE1)
    gl!.bindTexture(gl!.TEXTURE_2D, B.im.tex)
    gl!.uniform4fv(at('uRectA'), A.rect)
    gl!.uniform4fv(at('uRectB'), B.rect)
    gl!.uniform4fv(at('uCropA'), A.crop)
    gl!.uniform4fv(at('uCropB'), slow)
    gl!.uniform4fv(at('uBackA'), cover(A.im, 1.1))
    gl!.uniform4fv(at('uBackB'), cover(B.im, 1.1))
    gl!.uniform4fv(at('uToneA'), tone(A))
    gl!.uniform4fv(at('uToneB'), tone(B))
    gl!.uniform2f(at('uGrey'), GREY, GREY)
    gl!.uniform2f(at('uRes'), W, H)
    gl!.uniform2f(at('uLook'), look[0] * px, look[1] * px)
    gl!.uniform4f(
      at('uWave'),
      wave.x * px,
      wave.y * px,
      wave.t * 1500 * px,
      wave.t < 1.4 ? wave.k * (1 - wave.t / 1.4) : 0
    )
    gl!.uniform1f(at('uCut'), ease)
    gl!.uniform1f(at('uDir'), dir)
    gl!.uniform1f(at('uGlass'), glass)
    gl!.uniform1f(at('uFoot'), foot)
    gl!.uniform1f(at('uTime'), (t / 1000) % 60)
    gl!.uniform1f(at('uPx'), px)
    gl!.uniform1f(at('uRib'), Math.max(20, Math.min(34, W / px / 52)) * px)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
  }
  handle = requestAnimationFrame(frame)
  const handleMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    look1[0] = e.clientX / innerWidth - 0.5
    look1[1] = e.clientY / innerHeight - 0.5
  }
  window.addEventListener('pointermove', handleMove)

  let ask = 0
  return {
    preload: (src: string) => void picture(src),
    /** Resolves to false when the photo cannot be drawn and has to be shown as a plain image. */
    async show(src: string, mode: TStageMode, to = 1, from?: TBox): Promise<boolean | undefined> {
      const id = ++ask
      const im = await picture(src)
      if (id !== ask || gone) return undefined
      if (im === B.im && B.im.tex) {
        B.mode = mode
        aim()
        return true
      }
      A = B
      B = layer()
      B.im = im
      B.mode = mode
      dir = to
      born = performance.now()
      cut = from ? 1 : 0
      aim(true)
      if (from && im.tex && !calm) {
        // Step forward from where the photo sits in the note.
        B.rect = [from.x * px, from.y * px, from.w * px, from.h * px]
        const a = from.w / from.h
        const b = im.w / im.h
        const u = a < b ? a / b / 2 : 0.5
        const v = a > b ? b / a / 2 : 0.5
        B.crop = [0.5 - u, 0.5 - v, 0.5 + u, 0.5 + v]
      }
      return !!im.tex
    },
    mode(mode: TStageMode) {
      B.mode = mode
      aim()
    },
    glass(v: number) {
      glass1 = v
      dirty = true
    },
    foot(v: number) {
      foot1 = v
      dirty = true
    },
    pulse(x: number, y: number, k = 1) {
      if (!calm) Object.assign(wave, { x, y, k, t: 0 })
    },
    dispose() {
      gone = true
      cancelAnimationFrame(handle)
      observer.disconnect()
      window.removeEventListener('pointermove', handleMove)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
      canvas.remove()
    }
  }
}
