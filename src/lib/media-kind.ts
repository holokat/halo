import { TImetaInfo } from '@/types'
import { isImage, isMedia, YOUTUBE_ID_PATTERNS } from './url'

export type TMediaKind = 'photo' | 'video' | 'audio' | 'youtube'

const AUDIO_EXTENSIONS = ['mp3', 'wav', 'flac', 'aac', 'm4a', 'opus', 'wma']

function getExtension(url: string) {
  try {
    return new URL(url).pathname.split('.').pop()?.toLowerCase() ?? ''
  } catch {
    return ''
  }
}

export function getYoutubeId(url: string) {
  for (const pattern of YOUTUBE_ID_PATTERNS) {
    const id = url.match(pattern)?.[1]?.trim()
    if (id) return id
  }
  return null
}

export function getYoutubePhoto(url: string) {
  const id = getYoutubeId(url)
  return id ? `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg` : undefined
}

/** What an address shows. The note knows best; otherwise its ending tells. */
export function getMediaKind({
  url,
  mimeType
}: Pick<TImetaInfo, 'url' | 'mimeType'>): TMediaKind | undefined {
  if (mimeType?.startsWith('image/')) return 'photo'
  if (mimeType?.startsWith('video/')) return 'video'
  if (mimeType?.startsWith('audio/')) return 'audio'
  if (isImage(url)) return 'photo'
  if (isMedia(url)) return AUDIO_EXTENSIONS.includes(getExtension(url)) ? 'audio' : 'video'
  return getYoutubeId(url) ? 'youtube' : undefined
}
