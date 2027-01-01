import type { Event } from 'nostr-tools'
import { decodeInviteNpub } from '../../src/lib/invite'
import { fetchAvatar } from './assets'
import { CARD_HEIGHT, CARD_WIDTH } from './card'
import { renderInviteCard } from './invite-card'
import { isFastNoteNavigation } from './metadata'
import { escapeHtml, truncateText } from './note'
import { fetchProfile } from './relay'

const INVITE_PREVIEW_VERSION = '1'
const IMAGE_CACHE_SECONDS = 86400
/** Profile photos are often larger than the small ones on note cards allow. */
const MAX_PHOTO_BYTES = 1024 * 1024
const HOME_IMAGE = '/og/halo-home-v2.png'

/** The npub of whoever sent this link, if it is an invite. */
export function invitedBy(url: URL): string | null {
  const invite = url.pathname === '/' ? url.searchParams.get('invite') : null
  return decodeInviteNpub(invite) ? invite : null
}

export function inviterFrom(event?: Event): { name: string; picture: string } {
  try {
    const profile: Record<string, unknown> = event ? JSON.parse(event.content) : {}
    const field = (key: string) => {
      const value = profile[key]
      return typeof value === 'string' ? value.trim() : ''
    }
    return {
      name: truncateText(field('display_name') || field('name') || 'Someone', 40).text,
      picture: field('picture')
    }
  } catch {
    return { name: 'Someone', picture: '' }
  }
}

export function inviteMetadata(url: URL, npub: string, name: string) {
  const title = `${name} invited you to Halo`
  const description =
    'A quiet place to read and talk with real people. Joining takes a minute, with no email or phone number.'
  const image = new URL(
    `/og/invites/${npub}.png?v=${INVITE_PREVIEW_VERSION}`,
    url.origin
  ).toString()
  // Apps share this address on, so it has to keep the invite.
  const link = new URL(`/?invite=${npub}`, url.origin).toString()
  const tags = [
    ['property', 'og:url', link],
    ['property', 'og:type', 'website'],
    ['property', 'og:site_name', 'Halo'],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:image', image],
    ['property', 'og:image:type', 'image/png'],
    ['property', 'og:image:width', String(CARD_WIDTH)],
    ['property', 'og:image:height', String(CARD_HEIGHT)],
    ['property', 'og:image:alt', title],
    ['name', 'description', description],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', image],
    ['name', 'twitter:image:alt', title]
  ]
  return {
    title,
    html: tags
      .map(([kind, key, content]) => `<meta ${kind}="${key}" content="${escapeHtml(content)}" />`)
      .join('')
  }
}

/** People get the page at once. Only apps that draw a preview wait for the inviter's name. */
export async function withInviteMetadata(request: Request, response: Response): Promise<Response> {
  const url = new URL(request.url)
  const npub = invitedBy(url)
  const pubkey = decodeInviteNpub(npub)
  if (
    !npub ||
    !pubkey ||
    request.method !== 'GET' ||
    !response.headers.get('Content-Type')?.includes('text/html') ||
    isFastNoteNavigation(request)
  )
    return response

  const { name } = inviterFrom(await fetchProfile(pubkey).catch(() => undefined))
  const { title, html } = inviteMetadata(url, npub, name)
  const headers = new Headers(response.headers)
  headers.delete('Content-Length')
  headers.delete('ETag')
  headers.set('Cache-Control', 'no-store')
  const remove = {
    element: (element: Element) => {
      element.remove()
    }
  }
  return new HTMLRewriter()
    .on('meta[property^="og:"], meta[name^="twitter:"], meta[name="description"]', remove)
    .on('title', {
      element: (element) => {
        element.setInnerContent(title)
      }
    })
    .on('head', {
      element: (element) => {
        element.append(html, { html: true })
      }
    })
    .transform(new Response(response.body, { status: response.status, headers }))
}

export async function handleInviteImage(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const url = new URL(request.url)
  const npub = /^\/og\/invites\/(npub1[a-z0-9]+)\.png$/.exec(url.pathname)?.[1] ?? null
  const pubkey = decodeInviteNpub(npub)
  // The homepage picture is always a fair stand-in, so nobody ever sees a broken preview.
  const standIn = () => Response.redirect(new URL(HOME_IMAGE, url.origin).toString(), 302)
  if (!pubkey || !['GET', 'HEAD'].includes(request.method)) return standIn()

  const cacheUrl = new URL(`/og/cache/invites/${npub}.png`, url.origin)
  cacheUrl.searchParams.set('v', INVITE_PREVIEW_VERSION)
  const cacheKey = new Request(cacheUrl, { method: 'GET' })
  try {
    const cached = await caches.default.match(cacheKey)
    if (cached) return cached
    const event = await fetchProfile(pubkey)
    if (!event) return standIn()
    const { name, picture } = inviterFrom(event)
    const screenshot = await env.BROWSER.quickAction('screenshot', {
      html: renderInviteCard(name, await fetchAvatar(picture, MAX_PHOTO_BYTES)),
      viewport: { width: CARD_WIDTH, height: CARD_HEIGHT, deviceScaleFactor: 1 },
      screenshotOptions: { type: 'png', fullPage: false },
      gotoOptions: { waitUntil: 'load', timeout: 10000 },
      rejectResourceTypes: ['media', 'font', 'xhr', 'fetch', 'websocket'],
      cacheTTL: 0
    })
    if (!screenshot.ok || !screenshot.headers.get('Content-Type')?.startsWith('image/png')) {
      console.error(
        JSON.stringify({ event: 'invite_preview_render_failed', status: screenshot.status })
      )
      return standIn()
    }
    const response = new Response(screenshot.body, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': `public, max-age=${IMAGE_CACHE_SECONDS}`,
        'X-Content-Type-Options': 'nosniff'
      }
    })
    ctx.waitUntil(
      caches.default.put(cacheKey, response.clone()).catch(() => {
        console.error(JSON.stringify({ event: 'invite_preview_cache_write_failed' }))
      })
    )
    return response
  } catch {
    console.error(JSON.stringify({ event: 'invite_preview_failed' }))
    return standIn()
  }
}
