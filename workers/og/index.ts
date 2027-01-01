import { fetchAvatar } from './assets'
import { CARD_HEIGHT, CARD_WIDTH, renderNoteCard } from './card'
import { createNoteCard, escapeHtml, parseNoteReference } from './note'
import { NOTE_PREVIEW_VERSION, notePreviewPath } from '../../src/lib/note-preview'
import { fetchNote, fetchProfile } from './relay'
import {
  FALLBACK_NOTE_METADATA,
  NOTE_METADATA_CACHE_SECONDS,
  resolveNotePageMetadata,
  type NotePageMetadata
} from './metadata'

const IMAGE_CACHE_SECONDS = 86400
const MAX_PHOTO_BYTES = 3 * 1024 * 1024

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
    const card = createNoteCard(event, await fetchProfile(event.pubkey))
    const [avatar, photo] = await Promise.all([
      fetchAvatar(card.avatar),
      fetchAvatar(card.photo, MAX_PHOTO_BYTES, 4000)
    ])
    const takePicture = (photo: string) =>
      env.BROWSER.quickAction('screenshot', {
        html: renderNoteCard(card, avatar, photo),
        viewport: { width: CARD_WIDTH, height: CARD_HEIGHT, deviceScaleFactor: 1 },
        screenshotOptions: { type: 'png', fullPage: false },
        gotoOptions: { waitUntil: 'load', timeout: 10000 },
        // Only our trusted layout script runs. Note text is escaped and there
        // are no external requests in the screenshot document.
        rejectResourceTypes: ['media', 'font', 'xhr', 'fetch', 'websocket'],
        cacheTTL: 0
      })
    let screenshot = await takePicture(photo)
    // A photo may be too much for the browser. The words are still worth showing.
    if (photo && !screenshot.ok) screenshot = await takePicture('')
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

export function noteMetadata(
  url: URL,
  reference: string,
  metadata: NotePageMetadata = FALLBACK_NOTE_METADATA
) {
  const imageUrl = new URL(notePreviewPath(reference), url.origin).toString()
  const noteUrl = new URL(`/notes/${encodeURIComponent(reference)}`, url.origin).toString()
  const properties: Record<string, string> = {
    'og:url': noteUrl,
    'og:type': 'article',
    'og:site_name': 'Halo',
    'og:title': metadata.title,
    'og:description': metadata.description,
    'og:image': imageUrl,
    'og:image:type': 'image/png',
    'og:image:width': String(CARD_WIDTH),
    'og:image:height': String(CARD_HEIGHT),
    'og:image:alt': 'A note on Halo, with its words and its author in their halo'
  }
  const names: Record<string, string> = {
    description: properties['og:description'],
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

export async function withNoteMetadata(
  request: Request,
  response: Response,
  ctx: ExecutionContext
): Promise<Response> {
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
  const noteReference = parseNoteReference(reference)
  if (!noteReference) return response
  const metadata = await resolveNotePageMetadata(request, url, noteReference, ctx, {
    cache: caches.default,
    fetchNote
  })
  const headers = new Headers(response.headers)
  headers.delete('Content-Length')
  headers.delete('ETag')
  // Browser navigations get a cache lookup and relay prefetch. Preview clients
  // wait for a note only on a cache miss so they receive actual note metadata.
  // Never let a temporary fallback become an HTTP-cached metadata result.
  headers.set(
    'Cache-Control',
    metadata === FALLBACK_NOTE_METADATA
      ? 'no-store'
      : `public, max-age=${NOTE_METADATA_CACHE_SECONDS}`
  )
  headers.set(
    'Vary',
    appendVary(headers.get('Vary'), ['User-Agent', 'Sec-Fetch-Dest', 'Sec-Fetch-Mode'])
  )
  const html = new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  })
  return new HTMLRewriter()
    .on('meta[property^="og:"], meta[name^="twitter:"], meta[name="description"]', {
      element: (element) => {
        element.remove()
      }
    })
    .on('title', {
      element: (element) => {
        element.setInnerContent(metadata.title)
      }
    })
    .on('head', {
      element: (element) => {
        element.append(noteMetadata(url, reference, metadata), { html: true })
      }
    })
    .transform(html)
}

function appendVary(existing: string | null, values: string[]) {
  const vary = new Map<string, string>()
  for (const value of (existing ?? '').split(',')) {
    const normalized = value.trim()
    if (normalized) vary.set(normalized.toLowerCase(), normalized)
  }
  for (const value of values) vary.set(value.toLowerCase(), value)
  return [...vary.values()].join(', ')
}
