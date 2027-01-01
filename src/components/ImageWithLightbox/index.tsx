import { openCinema } from '@/components/Cinema/store'
import { cn } from '@/lib/utils'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { TImetaInfo } from '@/types'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Image from '../Image'

/** A photo inside an article. Pressing one opens every photo of that article in Cinema. */
export default function ImageWithLightbox({
  image,
  className,
  classNames = {}
}: {
  image: TImetaInfo
  className?: string
  classNames?: {
    wrapper?: string
  }
}) {
  const { t } = useTranslation()
  const { shouldAutoLoadMedia } = useContentPolicy()
  const [display, setDisplay] = useState(() => shouldAutoLoadMedia(image.pubkey))

  if (!display) {
    return (
      <button
        type="button"
        className="q-word"
        onClick={(e) => {
          e.stopPropagation()
          setDisplay(true)
        }}
      >
        {t('Show photo', { defaultValue: 'Show photo' })}
      </button>
    )
  }

  return (
    <button
      type="button"
      className="block w-full cursor-zoom-in"
      data-photo={image.url}
      aria-label={image.alt || t('Open photo', { defaultValue: 'Open photo' })}
      onClick={(e) => {
        e.stopPropagation()
        e.preventDefault()
        const self = e.currentTarget
        const all = Array.from(
          self.closest('[data-photos]')?.querySelectorAll<HTMLElement>('[data-photo]') ?? [self]
        )
        openCinema(
          { photos: all.map((el) => ({ url: el.dataset.photo!, pubkey: image.pubkey })) },
          Math.max(0, all.indexOf(self)),
          self
        )
      }}
    >
      <Image
        className={className}
        classNames={{
          wrapper: cn(classNames.wrapper),
          errorPlaceholder: 'aspect-square h-[30vh]'
        }}
        image={image}
      />
    </button>
  )
}
