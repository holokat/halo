import { handleApiRequest } from '../netlify/functions/api.mjs'
import { handleNoteImage, withNoteMetadata } from './og'
import { handleInviteImage, invitedBy, withInviteMetadata } from './og/invite'

const CLIENT_API_CACHE_CONTROL = 'public, max-age=60, stale-while-revalidate=300'
const STOCK_EDGE_CACHE_TTL_SECONDS = 15 * 60
const CANONICAL_HOSTNAME = 'haloapp.fyi'
const HSTS_HEADER_VALUE = 'max-age=31536000'

type ApiCachePolicy = {
  edgeTtlSeconds: number
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url)
    const canonicalRedirect = getCanonicalRedirect(url)
    if (canonicalRedirect) {
      return withProductionSecurityHeaders(canonicalRedirect, url.hostname)
    }

    const pathname = url.pathname
    const response = pathname.startsWith('/og/notes/')
      ? await handleNoteImage(request, env, ctx)
      : pathname.startsWith('/og/invites/')
        ? await handleInviteImage(request, env, ctx)
        : isBackendRoute(pathname)
          ? await handleWorkerApiRequest(request, env, ctx)
          : invitedBy(url)
            ? await withInviteMetadata(request, await env.ASSETS.fetch(request))
            : pathname.startsWith('/assets/')
              ? await getAppFile(request, env)
              : await withNoteMetadata(request, await env.ASSETS.fetch(request), ctx)

    return withProductionSecurityHeaders(response, url.hostname)
  }
} satisfies ExportedHandler<Env>

/**
 * For a moment after a release, a new file may not have reached every server yet, and a missing
 * file is answered with the home page. Saved as a script, that page would break the app, so try
 * again shortly, and otherwise say that the file is missing.
 */
async function getAppFile(request: Request, env: Env) {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 250 * attempt))
    const response = await env.ASSETS.fetch(request)
    if (!response.headers.get('content-type')?.includes('text/html')) return response
    await response.body?.cancel()
  }
  return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } })
}

function getCanonicalRedirect(url: URL) {
  const isApex = url.hostname === CANONICAL_HOSTNAME
  const isWww = url.hostname === `www.${CANONICAL_HOSTNAME}`
  if (!isApex && !isWww) {
    return null
  }

  if (url.protocol === 'https:' && isApex) {
    return null
  }

  url.protocol = 'https:'
  url.hostname = CANONICAL_HOSTNAME
  return Response.redirect(url.toString(), 308)
}

function withProductionSecurityHeaders(response: Response, hostname: string) {
  if (hostname !== CANONICAL_HOSTNAME && hostname !== `www.${CANONICAL_HOSTNAME}`) {
    return response
  }

  const headers = new Headers(response.headers)
  headers.set('Strict-Transport-Security', HSTS_HEADER_VALUE)
  headers.set('X-Content-Type-Options', 'nosniff')
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  })
}

async function handleWorkerApiRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const pathname = new URL(request.url).pathname
  const cachePolicy = request.method === 'GET' ? getApiCachePolicy(pathname) : null
  const cache = cachePolicy ? caches.default : null
  const cacheKey = cache ? createApiCacheKey(request) : null

  if (cache && cacheKey) {
    try {
      const cachedResponse = await cache.match(cacheKey)
      if (cachedResponse) {
        return createClientApiResponse(cachedResponse)
      }
    } catch {
      logCacheError('match', pathname)
    }
  }

  const response = await handleApiRequest(request, env)
  if (!cache || !cacheKey || !cachePolicy || response.status !== 200) {
    return response
  }

  const cacheWrite = cache
    .put(cacheKey, createEdgeCacheResponse(response.clone(), cachePolicy.edgeTtlSeconds))
    .catch(() => logCacheError('put', pathname))
  ctx.waitUntil(cacheWrite)

  return response
}

function isBackendRoute(pathname: string) {
  return (
    pathname === '/v1' ||
    pathname.startsWith('/v1/') ||
    pathname === '/.well-known' ||
    pathname.startsWith('/.well-known/')
  )
}

function getApiCachePolicy(pathname: string): ApiCachePolicy | null {
  if (pathname === '/v1/stocks/quote') {
    return { edgeTtlSeconds: STOCK_EDGE_CACHE_TTL_SECONDS }
  }

  return null
}

function createApiCacheKey(request: Request) {
  const url = new URL(request.url)
  url.hash = ''

  if (url.pathname === '/v1/stocks/quote') {
    const symbol = normalizeStockSymbolForCache(url.searchParams.get('symbol') || '')
    url.search = ''
    if (symbol) {
      url.searchParams.set('symbol', symbol)
    }
  }

  return new Request(url.toString(), { method: 'GET' })
}

function normalizeStockSymbolForCache(value: string) {
  const normalized = value.trim().replace(/^\$/, '').toUpperCase()
  return /^[A-Z][A-Z0-9.-]{0,9}$/.test(normalized) ? normalized : ''
}

function createEdgeCacheResponse(response: Response, edgeTtlSeconds: number) {
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', `public, max-age=${edgeTtlSeconds}`)

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  })
}

function createClientApiResponse(response: Response) {
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', CLIENT_API_CACHE_CONTROL)

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  })
}

function logCacheError(operation: 'match' | 'put', route: string) {
  console.error(
    JSON.stringify({
      event: 'worker_cache_error',
      operation,
      route
    })
  )
}
