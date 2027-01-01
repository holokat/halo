import { isMissingPart, reload } from '@/lib/app-update'
import mediaUpload, {
  preloadUploads,
  UPLOAD_ABORTED_ERROR_MSG
} from '@/services/media-upload.service'
import type { ImageAttachment } from '@/services/post-editor-cache.service'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

export const ATTACHABLE = 'image/*,video/*,audio/*'

export type TUpload = { file: File; progress: number; cancel: () => void }

const isAttachable = (file: File) =>
  /^(image|video|audio)\//.test(file.type) ||
  (!file.type && /\.(heic|heif|avif|mov|m4a)$/i.test(file.name))

/** Uploads what was picked, pasted or dropped, one at a time, and keeps the order. */
export function useAttachments(onAttached: (attachment: ImageAttachment) => void) {
  const { t } = useTranslation()
  const [uploads, setUploads] = useState<TUpload[]>([])
  const attached = useRef(onAttached)
  attached.current = onAttached
  const line = useRef(Promise.resolve())
  const controllers = useRef(new Set<AbortController>())

  useEffect(() => {
    preloadUploads()
    const all = controllers.current
    return () => all.forEach((controller) => controller.abort())
  }, [])

  const addFiles = useCallback(
    (files: File[]) => {
      const attachable = files.filter(isAttachable)
      if (attachable.length < files.length) {
        toast.error(
          t('Only photos, videos and sound can be attached.', {
            defaultValue: 'Only photos, videos and sound can be attached.'
          })
        )
      }

      attachable.forEach((file) => {
        const controller = new AbortController()
        controllers.current.add(controller)
        const remove = () => {
          controllers.current.delete(controller)
          setUploads((current) => current.filter((upload) => upload.file !== file))
        }
        const cancel = () => {
          controller.abort()
          remove()
        }
        setUploads((current) => [...current, { file, progress: 0, cancel }])

        line.current = line.current.then(async () => {
          if (controller.signal.aborted) return
          try {
            const { url } = await mediaUpload.upload(file, {
              signal: controller.signal,
              onProgress: (progress) =>
                setUploads((current) =>
                  current.map((upload) => (upload.file === file ? { ...upload, progress } : upload))
                )
            })
            // Some hosts can't be stopped halfway. What was cancelled stays out of the note.
            if (controller.signal.aborted) return
            const imetaTag = mediaUpload.getImetaTagByUrl(url)
            const mimeType = imetaTag?.find((item) => item.startsWith('m '))?.slice(2)
            attached.current({ url, imetaTag, mimeType: mimeType ?? (file.type || undefined) })
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error)
            if (controller.signal.aborted || message === UPLOAD_ABORTED_ERROR_MSG) return
            console.error('Error uploading file', error)
            if (isMissingPart(error)) {
              toast.error(
                t('Halo needs to update before you can add this. Your words are kept.', {
                  defaultValue: 'Halo needs to update before you can add this. Your words are kept.'
                }),
                {
                  duration: 20_000,
                  action: { label: t('Update', { defaultValue: 'Update' }), onClick: reload }
                }
              )
              return
            }
            toast.error(
              t('“{{name}}” couldn’t be added: {{message}}', {
                name: file.name,
                message,
                defaultValue: '“{{name}}” couldn’t be added: {{message}}',
                interpolation: { escapeValue: false }
              })
            )
          } finally {
            remove()
          }
        })
      })
    },
    [t]
  )

  return { uploads, addFiles }
}
