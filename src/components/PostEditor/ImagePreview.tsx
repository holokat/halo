import { ImageAttachment } from '@/services/post-editor-cache.service'
import { useTranslation } from 'react-i18next'

// Helper function to detect if a URL is a video
function isVideoUrl(url: string): boolean {
  try {
    const urlObj = new URL(url)
    const extension = urlObj.pathname.split('.').pop()?.toLowerCase()
    return ['mp4', 'webm', 'ogg', 'mov'].includes(extension || '')
  } catch {
    return false
  }
}

// Helper function to detect if a URL is audio
function isAudioUrl(url: string): boolean {
  try {
    const urlObj = new URL(url)
    const extension = urlObj.pathname.split('.').pop()?.toLowerCase()
    return ['mp3', 'wav', 'flac', 'aac', 'm4a', 'opus', 'wma'].includes(extension || '')
  } catch {
    return false
  }
}

export default function ImagePreview({
  images,
  onRemove,
  mode = 'default'
}: {
  images: ImageAttachment[]
  onRemove: (index: number) => void
  mode?: 'default' | 'mobile'
}) {
  const { t } = useTranslation()
  if (images.length === 0) return null

  return (
    <div className="q-attached" data-large={mode === 'mobile' || undefined}>
      {images.map((image, index) => (
        <figure key={`${image.url}-${index}`}>
          {(image.mimeType?.startsWith('video/') ?? isVideoUrl(image.url)) ? (
            <video
              src={image.url}
              poster={image.previewUrl}
              muted
              loop={image.gifLoop}
              autoPlay={image.gifLoop}
              playsInline
              preload="metadata"
            />
          ) : (image.mimeType?.startsWith('audio/') ?? isAudioUrl(image.url)) ? (
            <div>{t('Audio')}</div>
          ) : (
            <img src={image.url} alt={image.alt || t('Uploaded image')} loading="lazy" />
          )}
          <button type="button" className="q-w" onClick={() => onRemove(index)}>
            {t('Remove')}
          </button>
        </figure>
      ))}
    </div>
  )
}
