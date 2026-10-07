import { nip19, type Event, type Filter } from 'nostr-tools'

// Only public content kinds. Never render DMs, gift wraps, or private lists.
export const PUBLIC_NOTE_KINDS = [
  1, 20, 21, 22, 1063, 1222, 1244, 30023, 30311, 34235, 34236, 36787
]

export type NoteReference = { filter: Filter; key: string; relays: string[] }
export type MediaType = 'Video' | 'Audio' | 'Image'
export type NoteCard = {
  id: string
  author: string
  handle: string
  avatar: string
  date: string
  text: string
  truncated: boolean
  media: MediaType[]
  sensitive: boolean
}

export function parseNoteReference(value: string): NoteReference | null {
  if (value.length > 1600) return null
  if (/^[a-f0-9]{64}$/i.test(value)) {
    const id = value.toLowerCase()
    return { filter: { ids: [id], kinds: PUBLIC_NOTE_KINDS, limit: 1 }, key: id, relays: [] }
  }
  try {
    const decoded = nip19.decode(value)
    if (decoded.type === 'note') return parseNoteReference(decoded.data)
    if (decoded.type === 'nevent') {
      const reference = parseNoteReference(decoded.data.id)
      return reference && { ...reference, relays: decoded.data.relays ?? [] }
    }
    if (decoded.type === 'naddr' && PUBLIC_NOTE_KINDS.includes(decoded.data.kind)) {
      const { pubkey, kind, identifier, relays } = decoded.data
      return {
        filter: { authors: [pubkey], kinds: [kind], '#d': [identifier], limit: 1 },
        key: `${kind}:${pubkey}:${identifier}`,
        relays: relays ?? []
      }
    }
  } catch {
    /* Invalid public note reference. */
  }
  return null
}

export function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[character]!
  )
}

export function truncateText(text: string, limit: number) {
  const characters = Array.from(text)
  if (characters.length <= limit) return { text, truncated: false }
  let prefix = characters.slice(0, limit - 1).join('')
  const breakAt = prefix.lastIndexOf(' ')
  if (breakAt > prefix.length * 0.8) prefix = prefix.slice(0, breakAt)
  return { text: `${prefix.trimEnd()}…`, truncated: true }
}

export function mediaType(value: string): MediaType | null {
  const mime = value.toLowerCase()
  if (mime.startsWith('video/')) return 'Video'
  if (mime.startsWith('audio/')) return 'Audio'
  if (mime.startsWith('image/')) return 'Image'
  try {
    const pathname = new URL(value).pathname.toLowerCase()
    if (/\.(mp4|webm|mov|m4v|m3u8)$/.test(pathname)) return 'Video'
    if (/\.(mp3|m4a|wav|ogg|opus|flac|aac)$/.test(pathname)) return 'Audio'
    if (/\.(png|jpe?g|gif|webp|avif|heic)$/.test(pathname)) return 'Image'
  } catch {
    /* Not a URL or MIME type. */
  }
  return null
}

function safeProfile(profileEvent?: Event): Record<string, unknown> {
  try {
    const profile: unknown = JSON.parse(profileEvent?.content ?? '{}')
    if (profile && typeof profile === 'object' && !Array.isArray(profile)) {
      return profile as Record<string, unknown>
    }
  } catch {
    /* Profiles are user supplied and may be malformed. */
  }
  return {}
}

export function createNoteCard(event: Event, profileEvent?: Event): NoteCard {
  const profile = safeProfile(profileEvent)
  const field = (key: string) => (typeof profile[key] === 'string' ? profile[key].trim() : '')
  const npub = nip19.npubEncode(event.pubkey)
  const shortNpub = `${npub.slice(0, 12)}…${npub.slice(-6)}`
  const media = new Set<MediaType>()
  const isVoice = [1222, 1244].includes(event.kind)
  if ([21, 22, 34235, 34236].includes(event.kind)) media.add('Video')
  if (isVoice || event.kind === 36787) media.add('Audio')
  if (event.kind === 20) media.add('Image')
  if (event.kind === 30311) {
    const streaming = event.tags.find(([key]) => key === 'streaming')?.[1]
    media.add(mediaType(streaming ?? '') === 'Audio' ? 'Audio' : 'Video')
  }
  const mediaUrls = new Map<string, MediaType>()
  const eventMime = mediaType(event.tags.find(([key]) => key === 'm')?.[1] ?? '')
  for (const tag of event.tags) {
    if (tag[0] === 'imeta') {
      const url = tag.find((entry) => entry.startsWith('url '))?.slice(4) ?? ''
      const mime = tag.find((entry) => entry.startsWith('m '))?.slice(2) ?? ''
      // MIME information takes precedence over ambiguous container extensions.
      const type = isVoice ? 'Audio' : mediaType(mime) || mediaType(url)
      if (type) {
        media.add(type)
        if (url) mediaUrls.set(url, type)
      }
    } else if (['url', 'm', 'image'].includes(tag[0])) {
      const type =
        isVoice && tag[0] !== 'image'
          ? 'Audio'
          : tag[0] === 'url'
            ? eventMime || mediaType(tag[1] ?? '')
            : mediaType(tag[1] ?? '')
      if (type) {
        media.add(type)
        if (tag[0] === 'url') mediaUrls.set(tag[1], type)
      }
    }
  }
  let content = event.content.replace(/https?:\/\/[^\s<>]+/g, (url) => {
    const cleanUrl = url.replace(/[),.!?]+$/, '')
    const type = mediaUrls.get(cleanUrl) || (isVoice ? 'Audio' : mediaType(cleanUrl))
    if (!type) return url
    media.add(type)
    return ''
  })
  // Keep references readable without guessing identities or loading quoted notes.
  content = content.replace(
    /(?:nostr:)?(npub|nprofile|nevent|note|naddr)1[a-z0-9]+/g,
    (_match, prefix: string) =>
      ['npub', 'nprofile'].includes(prefix) ? '[Profile]' : '[Quoted note]'
  )
  if (event.kind === 30023) {
    content = event.tags.find(([key]) => key === 'title')?.[1] || content
  } else if ([21, 22, 1063, 30311, 34235, 34236, 36787].includes(event.kind)) {
    content =
      event.tags.find(([key]) => key === 'title')?.[1] ||
      event.tags.find(([key]) => key === 'summary')?.[1] ||
      content
  }
  const sensitive = event.tags.some(([key]) => key === 'content-warning')
  content = sensitive ? 'Sensitive content' : content.replace(/\s+/g, ' ').trim()
  if (!content) content = media.size ? `${[...media].join(' and ')} note` : 'Open this note on Halo'
  const excerpt = truncateText(content, 440)
  return {
    id: event.id,
    author: truncateText(field('display_name') || field('name') || shortNpub, 56).text,
    // nip05 is displayed as supplied, without implying verification.
    handle: truncateText(field('nip05') || (field('name') ? `@${field('name')}` : shortNpub), 64)
      .text,
    avatar: field('picture'),
    date: new Date(event.created_at * 1000).toLocaleDateString('en-US', {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    }),
    text: excerpt.text,
    truncated: excerpt.truncated || (event.kind === 30023 && content !== event.content),
    media: [...media],
    sensitive
  }
}

export function noteGradient(id: string) {
  const seed = Number.parseInt(id.slice(0, 8), 16) >>> 0
  const hue = seed % 360
  const second = (hue + 45 + ((seed >>> 8) % 65)) % 360
  const third = (hue + 135 + ((seed >>> 16) % 65)) % 360
  return `radial-gradient(ellipse at 15% 10%, hsl(${second} 95% 68%), transparent 65%), radial-gradient(ellipse at 90% 90%, hsl(${third} 95% 65%), transparent 65%), linear-gradient(${115 + (seed % 65)}deg, hsl(${hue} 88% 58%), hsl(${second} 92% 56%))`
}
