export const NOTE_PREVIEW_VERSION = '4'

export function notePreviewPath(reference: string) {
  return `/og/notes/${encodeURIComponent(reference)}.png?v=${NOTE_PREVIEW_VERSION}`
}
