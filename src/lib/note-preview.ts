export const NOTE_PREVIEW_VERSION = '1'

export function notePreviewPath(reference: string) {
  return `/og/notes/${encodeURIComponent(reference)}.png?v=${NOTE_PREVIEW_VERSION}`
}
