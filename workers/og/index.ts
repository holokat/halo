import { fetchAvatar, fetchHaloLogo } from './assets'
import { CARD_HEIGHT, CARD_WIDTH, renderNoteCard } from './card'
import { createNoteCard, escapeHtml, parseNoteReference } from './note'
import { NOTE_PREVIEW_VERSION, notePreviewPath } from '../../src/lib/note-preview'
import { fetchNote, fetchProfile } from './relay'

const IMAGE_CACHE_SECONDS = 86400

export async function handleNoteImage(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } })
  }
  const url = new URL(request.url)
  const match = /^\/og\/notes\/([^/]+)\.png$/.exec(url.pathname)
  let value = ''
  try {
    value = decodeURIComponent(match?.[1] ?? '')
  } catch {
    /* Bad encoding. */
  }
  const reference = parseNoteReference(value)
  if (!reference) return failure(400, 'Invalid public note reference')
  const cacheUrl = new URL(`/og/cache/${encodeURIComponent(reference.key)}.png`, url.origin)
  cacheUrl.searchParams.set('v', NOTE_PREVIEW_VERSION)
  const cacheKey = new Request(cacheUrl, { method: 'GET' })
  try {
    const cached = await caches.default.match(cacheKey)
    if (cached) return headResponse(request, cached)
    const event = await fetchNote(reference)
    if (!event)
      return failure(404, 'Public note not found on preview relays', { 'Retry-After': '60' })
    const [profile, logo] = await Promise.all([
      fetchProfile(event.pubkey),
      fetchHaloLogo(request, env.ASSETS)
    ])
    const card = createNoteCard(event, profile)
    const avatar = await fetchAvatar(card.avatar)
    const screenshot = await env.BROWSER.quickAction('screenshot', {
      html: renderNoteCard(card, logo, avatar),
      viewport: { width: CARD_WIDTH, height: CARD_HEIGHT, deviceScaleFactor: 1 },
      screenshotOptions: { type: 'png', fullPage: false },
      gotoOptions: { waitUntil: 'load', timeout: 10000 },
      // Only our trusted layout script runs. Note text is escaped and there
      // are no external requests in the screenshot document.
      rejectResourceTypes: ['media', 'font', 'xhr', 'fetch', 'websocket'],
      cacheTTL: 0
    })
    if (!screenshot.ok || !screenshot.headers.get('Content-Type')?.startsWith('image/png')) {
      console.error(
        JSON.stringify({ event: 'note_preview_render_failed', status: screenshot.status })
      )
      return failure(503, 'Note preview temporarily unavailable', { 'Retry-After': '60' })
    }
    const response = new Response(screenshot.body, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': `public, max-age=${IMAGE_CACHE_SECONDS}`,
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline; filename="halo-note.png"'
      }
    })
    ctx.waitUntil(
      caches.default.put(cacheKey, response.clone()).catch(() => {
        console.error(JSON.stringify({ event: 'note_preview_cache_write_failed' }))
      })
    )
    return headResponse(request, response)
  } catch {
    console.error(JSON.stringify({ event: 'note_preview_failed' }))
    return failure(503, 'Note preview temporarily unavailable', { 'Retry-After': '60' })
  }
}

function headResponse(request: Request, response: Response) {
  return request.method === 'HEAD'
    ? new Response(null, { status: response.status, headers: response.headers })
    : response
}

function failure(status: number, message: string, extraHeaders: Record<string, string> = {}) {
  return new Response(message, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders
    }
  })
}

export function noteMetadata(url: URL, reference: string) {
  const imageUrl = new URL(notePreviewPath(reference), url.origin).toString()
  const noteUrl = new URL(`/notes/${encodeURIComponent(reference)}`, url.origin).toString()
  const properties: Record<string, string> = {
    'og:url': noteUrl,
    'og:type': 'article',
    'og:site_name': 'Halo',
    'og:title': 'Note on Halo',
    'og:description': 'Open this note on Halo',
    'og:image': imageUrl,
    'og:image:type': 'image/png',
    'og:image:width': String(CARD_WIDTH),
    'og:image:height': String(CARD_HEIGHT),
    'og:image:alt': 'A note on Halo with its author and text against a colorful gradient'
  }
  const names: Record<string, string> = {
    'twitter:card': 'summary_large_image',
    'twitter:title': properties['og:title'],
    'twitter:description': properties['og:description'],
    'twitter:image': imageUrl,
    'twitter:image:alt': properties['og:image:alt']
  }
  return (
    Object.entries(properties)
      .map(
        ([property, content]) => `<meta property="${property}" content="${escapeHtml(content)}" />`
      )
      .join('') +
    Object.entries(names)
      .map(([name, content]) => `<meta name="${name}" content="${escapeHtml(content)}" />`)
      .join('')
  )
}

export function withNoteMetadata(request: Request, response: Response): Response {
  if (
    !['GET', 'HEAD'].includes(request.method) ||
    !response.headers.get('Content-Type')?.includes('text/html')
  )
    return response
  const url = new URL(request.url)
  const match = /^\/notes\/([^/]+)\/?$/.exec(url.pathname)
  if (!match) return response
  let reference: string
  try {
    reference = decodeURIComponent(match[1])
  } catch {
    return response
  }
  if (!parseNoteReference(reference)) return response
  const headers = new Headers(response.headers)
  headers.delete('Content-Length')
  headers.delete('ETag')
  // Render metadata immediately. Normal note navigation never waits on relays
  // or a screenshot, and crawlers need not execute React to find the PNG URL.
  headers.set('Cache-Control', 'public, max-age=300')
  const html = new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  })
  return new HTMLRewriter()
    .on('meta[property^="og:"], meta[name^="twitter:"]', {
      element: (element) => {
        element.remove()
      }
    })
    .on('head', {
      element: (element) => {
        element.append(noteMetadata(url, reference), { html: true })
      }
    })
    .transform(html)
}
