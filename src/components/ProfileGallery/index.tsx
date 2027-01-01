import { openCinema } from '@/components/Cinema/store'
import { useFetchGallery } from '@/hooks/useFetchGallery'
import { TGalleryImage } from '@/types'
import { useTranslation } from 'react-i18next'
import Image from '../Image'

/** The photos someone chose for their profile, on one strip. */
export default function ProfileGallery({
  pubkey,
  gallery: legacyGallery,
  maxImages = 24
}: {
  pubkey?: string
  gallery?: TGalleryImage[] // Legacy format (deprecated)
  maxImages?: number
}) {
  const { t } = useTranslation()
  const { images } = useFetchGallery(pubkey)
  const gallery: TGalleryImage[] = (
    images.length
      ? images.map(({ url, description, link }) => ({ url, description, link }))
      : (legacyGallery ?? [])
  ).slice(0, maxImages)

  if (!gallery.length) return null

  return (
    <section
      className="qs mb-4"
      data-shape="many"
      data-small=""
      aria-label={t('Gallery', { defaultValue: 'Gallery' })}
    >
      {gallery.map((photo, index) => (
        <button
          key={`${photo.url}-${index}`}
          type="button"
          className="qs-shot"
          aria-label={
            photo.description ||
            t('Open photo {{n}} of {{count}}', {
              n: index + 1,
              count: gallery.length,
              defaultValue: 'Open photo {{n}} of {{count}}'
            })
          }
          onClick={(e) =>
            openCinema(
              {
                photos: gallery.map(({ url, description, link }) => ({
                  url,
                  pubkey,
                  caption: description,
                  link
                }))
              },
              index,
              e.currentTarget
            )
          }
        >
          <Image
            image={{ url: photo.url, pubkey }}
            className="h-full w-full object-cover"
            classNames={{ wrapper: 'h-full w-full' }}
          />
        </button>
      ))}
    </section>
  )
}
