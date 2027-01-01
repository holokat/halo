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

class PostEditorCacheService {
  static instance: PostEditorCacheService

  private postContentCache: Map<string, Content> = new Map()
  private postSettingsCache: Map<string, TPostSettings> = new Map()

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
