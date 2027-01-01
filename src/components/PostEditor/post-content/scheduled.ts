// Kept apart from submission.ts, which every visit loads: this one brings the editor along.
import { parseTextToEditorJson } from '@/lib/tiptap'
import postEditorCache from '@/services/post-editor-cache.service'
import type { TScheduledPost } from '@/services/scheduled-posts.service'

/** Lays a scheduled note out in the note window, ready to be changed. */
export function openScheduledPost({ id, payload, scheduledFor }: TScheduledPost) {
  const key = { scheduledId: id }
  postEditorCache.setPostContentCache(key, payload.content ?? parseTextToEditorJson(payload.text))
  postEditorCache.setPostSettingsCache(key, {
    isNsfw: payload.isNsfw,
    isPoll: payload.isPoll,
    pollCreateData: payload.pollCreateData,
    addClientTag: payload.addClientTag,
    images: payload.images,
    scheduledFor,
    minPow: payload.minPow
  })
}
