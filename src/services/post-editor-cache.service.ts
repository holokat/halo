import { KeptMap } from '@/lib/kept-map'
import { TPollCreateData } from '@/types'
import { Content } from '@tiptap/react'
import { Event } from 'nostr-tools'

export type ImageAttachment = {
  url: string
  alt?: string
  mimeType?: string
  fileSizeBytes?: number
  width?: number
  height?: number
  gifLoop?: boolean
  previewUrl?: string
  imetaTag?: string[]
}

type TPostSettings = {
  isNsfw?: boolean
  isPoll?: boolean
  pollCreateData?: TPollCreateData
  addClientTag?: boolean
  images?: ImageAttachment[]
  scheduledFor?: number | null
  minPow?: number
  activeLocalDraftId?: string | null
}

/** What is being written: a new note, an answer, or a scheduled note that is being changed. */
export type TComposerKey = { defaultContent?: string; parentEvent?: Event; scheduledId?: string }

/** This runs as the app starts, so it looks for itself and leaves the editor's code for later. */
const hasWords = (content: unknown): boolean => {
  if (typeof content === 'string') return !!content.trim()
  if (Array.isArray(content)) return content.some(hasWords)
  if (!content || typeof content !== 'object') return false
  const {
    type,
    text,
    content: inside
  } = content as {
    type?: string
    text?: string
    content?: unknown
  }
  return !!text?.trim() || type === 'mention' || type === 'emoji' || hasWords(inside)
}

class PostEditorCacheService {
  static instance: PostEditorCacheService

  private postContentCache = new KeptMap<Content>('words')
  private postSettingsCache = new KeptMap<TPostSettings>('settings')

  constructor() {
    if (!PostEditorCacheService.instance) {
      PostEditorCacheService.instance = this
    }
    return PostEditorCacheService.instance
  }

  getPostContentCache(key: TComposerKey = {}) {
    return this.postContentCache.get(this.generateCacheKey(key)) ?? key.defaultContent
  }

  setPostContentCache(key: TComposerKey, content: Content) {
    this.postContentCache.set(this.generateCacheKey(key), content)
  }

  getPostSettingsCache(key: TComposerKey = {}): TPostSettings | undefined {
    return this.postSettingsCache.get(this.generateCacheKey(key))
  }

  setPostSettingsCache(key: TComposerKey, settings: TPostSettings) {
    this.postSettingsCache.set(this.generateCacheKey(key), settings)
  }

  /** Whether a new note was being written when the page went away. */
  hasUnfinishedNote() {
    return hasWords(this.getPostContentCache()) || !!this.getPostSettingsCache()?.images?.length
  }

  clearPostCache(key: TComposerKey) {
    const cacheKey = this.generateCacheKey(key)
    this.postContentCache.delete(cacheKey)
    this.postSettingsCache.delete(cacheKey)
  }

  generateCacheKey({ defaultContent = '', parentEvent, scheduledId }: TComposerKey): string {
    if (scheduledId) return `scheduled ${scheduledId}`
    return parentEvent ? parentEvent.id : defaultContent
  }
}

const instance = new PostEditorCacheService()
export default instance
