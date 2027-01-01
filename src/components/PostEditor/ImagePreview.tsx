import type { ImageAttachment } from '@/services/post-editor-cache.service'
import '@/styles/along.css'
import { IconCrossSmall } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCrossSmall'
import { IconPlay } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconPlay'
import { IconVolumeFull } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconVolumeFull'
import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

const getExtension = (url: string) => {
  try {
    return new URL(url).pathname.split('.').pop()?.toLowerCase() ?? ''
  } catch {
    return ''
  }
}
const isVideo = ({ url, mimeType }: ImageAttachment) =>
  mimeType?.startsWith('video/') ?? ['mp4', 'webm', 'ogg', 'mov'].includes(getExtension(url))
const isAudio = ({ url, mimeType }: ImageAttachment) =>
  mimeType?.startsWith('audio/') ??
  ['mp3', 'wav', 'flac', 'aac', 'm4a', 'opus', 'wma'].includes(getExtension(url))

/** What goes along with a note, small enough to keep the words in view. */
export default function ImagePreview({
  images,
  onRemove,
  children
}: {
  images: ImageAttachment[]
  onRemove?: (index: number) => void
  /** More to show in the same row, such as the card of a link. */
  children?: ReactNode
}) {
  const { t } = useTranslation()
  if (images.length === 0 && !children) return null

  return (
    <div className="w-along">
      {images.map((image, index) => (
        <figure key={`${image.url}-${index}`}>
          {isAudio(image) ? (
            <div>
              <IconVolumeFull />
            </div>
          ) : isVideo(image) ? (
            <>
              <video
                src={image.url}
                poster={image.previewUrl}
                muted
                loop={image.gifLoop}
                autoPlay={image.gifLoop}
                playsInline
                preload="metadata"
              />
              {!image.gifLoop && <IconPlay className="w-along-play" />}
            </>
          ) : (
            <img src={image.url} alt={image.alt || t('Uploaded image')} loading="lazy" />
          )}
          {onRemove && (
            <button
              type="button"
              onClick={() => onRemove(index)}
              aria-label={t('Remove')}
              title={t('Remove')}
            >
              <IconCrossSmall />
            </button>
          )}
        </figure>
      ))}
      {children}
    </div>
  )
}
