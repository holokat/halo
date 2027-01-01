import { getMediaKind, getYoutubePhoto } from '@/lib/media-kind'
import type { ImageAttachment } from '@/services/post-editor-cache.service'
import '@/styles/along.css'
import { IconCrossSmall } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCrossSmall'
import { IconPlay } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconPlay'
import { IconVolumeFull } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconVolumeFull'
import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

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
  if (images.length === 0 && !children) return null

  return (
    <div className="w-along">
      {images.map((image, index) => (
        <AlongFigure
          key={`${image.url}-${index}`}
          image={image}
          onRemove={onRemove && (() => onRemove(index))}
        />
      ))}
      {children}
    </div>
  )
}

export function AlongFigure({
  image,
  onRemove
}: {
  image: ImageAttachment
  onRemove?: () => void
}) {
  const { t } = useTranslation()
  const kind = getMediaKind(image)

  return (
    <figure>
      {kind === 'audio' ? (
        <div>
          <IconVolumeFull />
        </div>
      ) : kind === 'video' ? (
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
      ) : kind === 'youtube' ? (
        <>
          <img src={getYoutubePhoto(image.url)} alt={t('Video', { defaultValue: 'Video' })} />
          <IconPlay className="w-along-play" />
        </>
      ) : (
        <img src={image.url} alt={image.alt || t('Uploaded image')} loading="lazy" />
      )}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={t('Remove')} title={t('Remove')}>
          <IconCrossSmall />
        </button>
      )}
    </figure>
  )
}
