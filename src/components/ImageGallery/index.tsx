import { openCinema, rememberReel } from '@/components/Cinema/store'
import { cn } from '@/lib/utils'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { TImetaInfo } from '@/types'
import { Event } from 'nostr-tools'
import { CSSProperties, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Image from '../Image'
import ObscuredImagePreview from './ObscuredImagePreview'

/**
 * Photos in a note. One runs wider than the words, or stands tall beside them; several become
 * a strip you can slide along. Pressing any of them opens the whole set in Cinema.
 */
export default function ImageGallery({
  className,
  images,
  start = 0,
  end = images.length,
  mustLoad = false,
  compactMedia = false,
  event
}: {
  className?: string
  images: TImetaInfo[]
  start?: number
  end?: number
  mustLoad?: boolean
  compactMedia?: boolean
  event?: Event
}) {
  const { t } = useTranslation()
  const { shouldAutoLoadMedia } = useContentPolicy()
  const [shown, setShown] = useState<Set<string>>(new Set())
  const [sizes, setSizes] = useState<Record<string, { width: number; height: number }>>({})
  const photos = images.slice(start, end)
  if (!photos.length) return null

  const ratioOf = (image: TImetaInfo) => {
    const dim = sizes[image.url] ?? image.dim
    return dim?.width && dim.height ? dim.width / dim.height : undefined
  }
  const isShown = (image: TImetaInfo) =>
    mustLoad || shown.has(image.url) || shouldAutoLoadMedia(image.pubkey)
  const show = (url: string) => setShown((current) => new Set(current).add(url))

  const open = (e: React.MouseEvent<HTMLElement>, index: number) => {
    e.stopPropagation()
    e.preventDefault()
    openCinema({ photos: images, event }, start + index, e.currentTarget)
  }

  if (compactMedia) {
    return (
      <div className={cn('flex flex-wrap gap-2', className)}>
        {photos.map((image, i) =>
          isShown(image) ? (
            <button key={i} type="button" className="size-20" onClick={(e) => open(e, i)}>
              <Image
                image={image}
                className="h-20 w-20 object-cover"
                classNames={{ errorPlaceholder: 'h-20 w-20' }}
              />
            </button>
          ) : (
            <ObscuredImagePreview
              key={i}
              image={image}
              label={t('Show photo', { defaultValue: 'Show photo' })}
              className="size-20"
              compact
              onView={(e) => {
                e.stopPropagation()
                show(image.url)
              }}
            />
          )
        )}
      </div>
    )
  }

  const firstRatio = ratioOf(photos[0]) ?? 1.5
  const shape = photos.length > 1 ? 'many' : firstRatio >= 1.12 ? 'wide' : 'tall'
  const label = (index: number) =>
    images.length > 1
      ? t('Open photo {{n}} of {{count}}', {
          n: start + index + 1,
          count: images.length,
          defaultValue: 'Open photo {{n}} of {{count}}'
        })
      : t('Open photo', { defaultValue: 'Open photo' })

  return (
    <div
      ref={(element) =>
        rememberReel(element, photos.every(isShown) ? { photos: images, event } : null)
      }
      data-reel=""
      className={className}
    >
      <div className="qs" data-shape={shape}>
        {photos.map((image, i) => {
          const ratio = Math.min(9, Math.max(0.42, ratioOf(image) ?? (shape === 'wide' ? 1.5 : 1)))
          const style = { aspectRatio: ratio, '--ratio': ratio } as CSSProperties
          return isShown(image) ? (
            <button
              key={`${image.url}-${i}`}
              type="button"
              className="qs-shot"
              style={style}
              aria-label={image.alt || label(i)}
              onClick={(e) => open(e, i)}
            >
              <Image
                image={image}
                className="h-full w-full object-cover"
                classNames={{ wrapper: 'h-full w-full', errorPlaceholder: 'min-h-40' }}
                onSize={(width, height) =>
                  setSizes((current) =>
                    current[image.url] ? current : { ...current, [image.url]: { width, height } }
                  )
                }
              />
            </button>
          ) : (
            <div key={`${image.url}-${i}`} className="qs-shot" style={style}>
              <ObscuredImagePreview
                image={image}
                label={t('Show photo', { defaultValue: 'Show photo' })}
                className="h-full w-full"
                onView={(e) => {
                  e.stopPropagation()
                  show(image.url)
                }}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
