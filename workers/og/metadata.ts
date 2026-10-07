import type { Event } from 'nostr-tools'
import { createNoteCard, truncateText, type NoteReference } from './note'

export const NOTE_METADATA_CACHE_SECONDS = 300
const NOTE_METADATA_VERSION = '1'

export type NotePageMetadata = { title: string; description: string }

type MetadataCache = Pick<Cache, 'match' | 'put'>
type NoteMetadataDependencies = {
  cache: MetadataCache
  fetchNote: (reference: NoteReference) => Promise<Event | null>
}

export const FALLBACK_NOTE_METADATA: NotePageMetadata = {
  title: 'Note on Halo',
  description: 'Open this note on Halo'
}

export function createNotePageMetadata(event: Event): NotePageMetadata {
  const card = createNoteCard(event)
  return {
    title: truncateText(card.text, 90).text,
    description: truncateText(card.text, 320).text
  }
}

export function noteMetadataCacheKey(url: URL, reference: NoteReference) {
  const cacheUrl = new URL(
    `/og/cache/note-metadata/${encodeURIComponent(reference.key)}.json`,
    url.origin
  )
  cacheUrl.searchParams.set('v', NOTE_METADATA_VERSION)
  return new Request(cacheUrl, { method: 'GET' })
}

function isNotePageMetadata(value: unknown): value is NotePageMetadata {
  if (!value || typeof value !== 'object') return false
  const metadata = value as Record<string, unknown>
  return typeof metadata.title === 'string' && typeof metadata.description === 'string'
}

export async function readCachedNotePageMetadata(
  cache: MetadataCache,
  cacheKey: Request
): Promise<NotePageMetadata | null> {
  try {
    const cached = await cache.match(cacheKey)
    if (!cached) return null
    const metadata: unknown = await cached.json()
    return isNotePageMetadata(metadata) ? metadata : null
  } catch {
    return null
  }
}

export async function fetchAndCacheNotePageMetadata(
  reference: NoteReference,
  cacheKey: Request,
  { cache, fetchNote: getNote }: NoteMetadataDependencies
): Promise<NotePageMetadata | null> {
  const event = await getNote(reference)
  if (!event) return null
  const metadata = createNotePageMetadata(event)
  try {
    await cache.put(
      cacheKey,
      new Response(JSON.stringify(metadata), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': `public, max-age=${NOTE_METADATA_CACHE_SECONDS}`
        }
      })
    )
  } catch {
    console.error(JSON.stringify({ event: 'note_metadata_cache_write_failed' }))
  }
  return metadata
}

export function isFastNoteNavigation(request: Request) {
  const destination = request.headers.get('Sec-Fetch-Dest')
  const mode = request.headers.get('Sec-Fetch-Mode')
  if (destination === 'document' && mode === 'navigate') return true

  const userAgent = request.headers.get('User-Agent') ?? ''
  const isKnownBot =
    /\b(googlebot|bingbot|googleother|yandexbot|baiduspider|facebookexternalhit|facebot|twitterbot|linkedinbot|discordbot|slackbot|whatsapp|telegrambot|embedly|pinterest|bingpreview|applebot|duckduckbot|gptbot|claudebot|perplexitybot|\w+(?:bot|crawler|spider)|bot|crawler|spider|slurp)\b/i.test(
      userAgent
    )
  return userAgent.includes('Mozilla/') && !isKnownBot
}

export async function resolveNotePageMetadata(
  request: Request,
  url: URL,
  reference: NoteReference,
  ctx: Pick<ExecutionContext, 'waitUntil'>,
  dependencies: NoteMetadataDependencies
): Promise<NotePageMetadata> {
  const cacheKey = noteMetadataCacheKey(url, reference)
  const cached = await readCachedNotePageMetadata(dependencies.cache, cacheKey)
  if (cached) return cached

  if (request.method === 'HEAD') return FALLBACK_NOTE_METADATA

  if (request.method === 'GET' && isFastNoteNavigation(request)) {
    ctx.waitUntil(
      fetchAndCacheNotePageMetadata(reference, cacheKey, dependencies).catch(() => {
        console.error(JSON.stringify({ event: 'note_metadata_prefetch_failed' }))
      })
    )
    return FALLBACK_NOTE_METADATA
  }

  try {
    return (
      (await fetchAndCacheNotePageMetadata(reference, cacheKey, dependencies)) ??
      FALLBACK_NOTE_METADATA
    )
  } catch {
    console.error(JSON.stringify({ event: 'note_metadata_fetch_failed' }))
    return FALLBACK_NOTE_METADATA
  }
}
