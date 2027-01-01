import { Buffer } from 'node:buffer'

const MAX_AVATAR_BYTES = 256 * 1024
const MAX_REDIRECTS = 3

export function publicImageUrl(value: string): URL | null {
  try {
    const url = new URL(value)
    const hostname = url.hostname.toLowerCase()
    // No credentials, IP literals, private host names, or alternate ports.
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      !hostname.includes('.') ||
      hostname.includes(':') ||
      /^[\d.]+$/.test(hostname) ||
      /\.(localhost|local|internal|test|invalid)$/.test(hostname) ||
      hostname === 'localhost' ||
      hostname.endsWith('.workers.dev') ||
      hostname === 'haloapp.fyi' ||
      hostname.endsWith('.haloapp.fyi')
    )
      return null
    return url
  } catch {
    return null
  }
}

/** Many photo hosts send people on to their storage. Every address on the way has to be public. */
async function fetchPublicImage(first: URL, signal: AbortSignal): Promise<Response | null> {
  let url: URL | null = first
  for (let i = 0; url && i <= MAX_REDIRECTS; i++) {
    const response: Response = await fetch(url, {
      redirect: 'manual',
      signal,
      headers: { Accept: 'image/*' }
    })
    if (![301, 302, 303, 307, 308].includes(response.status)) return response
    const next = response.headers.get('Location')
    await response.body?.cancel()
    url = next && URL.canParse(next, url.href) ? publicImageUrl(new URL(next, url.href).href) : null
  }
  return null
}

export async function fetchAvatar(
  value: string,
  maxBytes = MAX_AVATAR_BYTES,
  timeoutMs = 2000
): Promise<string> {
  const url = publicImageUrl(value)
  if (!url) return ''
  try {
    const response = await fetchPublicImage(url, AbortSignal.timeout(timeoutMs))
    if (!response) return ''
    const type = (response.headers.get('Content-Type') ?? '').split(';')[0].trim().toLowerCase()
    if (
      !response.ok ||
      !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(type) ||
      Number(response.headers.get('Content-Length')) > maxBytes ||
      !response.body
    )
      return ''
    const reader = response.body.getReader()
    const chunks: Uint8Array[] = []
    let size = 0
    while (true) {
      const { done, value: chunk } = await reader.read()
      if (done) break
      size += chunk.byteLength
      if (size > maxBytes) {
        await reader.cancel()
        return ''
      }
      chunks.push(chunk)
    }
    return `data:${type};base64,${Buffer.concat(chunks).toString('base64')}`
  } catch {
    return ''
  }
}
