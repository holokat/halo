import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useTextOnlyMode } from '@/providers/TextOnlyModeProvider'
import { TImetaInfo } from '@/types'
import { IconImages1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconImages1'
import { useTranslation } from 'react-i18next'
import Image from '../Image'

const MAX_PHOTOS = 4

/** The photos in a note, small, for places that only hint at what the note says. */
export default function PreviewPhotos({ photos }: { photos: TImetaInfo[] }) {
  const { t } = useTranslation()
  const { shouldAutoLoadMedia } = useContentPolicy()
  const { textOnlyMode } = useTextOnlyMode()
  if (!photos.length) return null

  // The same photos that wait for a press in the feed are not shown here either.
  const shown = textOnlyMode ? [] : photos.filter((photo) => shouldAutoLoadMedia(photo.pubkey))
  if (!shown.length) {
    return (
      <span className="cp-hidden">
        <IconImages1 size={17} aria-hidden />
        {photos.length > 1
          ? t('{{count}} photos', { count: photos.length, defaultValue: '{{count}} photos' })
          : t('Photo', { defaultValue: 'Photo' })}
      </span>
    )
  }

  const rest = shown.length - MAX_PHOTOS
  return (
    <span className="cp-photos">
      {shown.slice(0, MAX_PHOTOS).map((photo, index) => (
        <Image
          key={`${photo.url}-${index}`}
          image={photo}
          alt={photo.alt || t('Photo', { defaultValue: 'Photo' })}
          classNames={{ wrapper: 'cp-photo' }}
        />
      ))}
      {rest > 0 && <span className="cp-rest">+{rest}</span>}
    </span>
  )
}
