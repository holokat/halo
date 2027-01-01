import { getMediaKind, getYoutubePhoto, TMediaKind } from '@/lib/media-kind'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useTextOnlyMode } from '@/providers/TextOnlyModeProvider'
import { TImetaInfo } from '@/types'
import { IconPlay } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconPlay'
import { IconImages1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconImages1'
import { IconVideoClip } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconVideoClip'
import { IconVoiceHigh } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconVoiceHigh'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Image from '../Image'
import { formatVideoTime } from '../VideoPlayer/VideoFrame'

const MAX_SHOWN = 4

/** The photos, videos and sounds in a note, small, for places that only hint at what it says. */
export default function PreviewMedia({ items }: { items: TImetaInfo[] }) {
  const { t } = useTranslation()
  const { shouldAutoLoadMedia } = useContentPolicy()
  const { textOnlyMode } = useTextOnlyMode()
  if (!items.length) return null

  // What waits for a press in the feed is not shown here either.
  const shown = textOnlyMode ? [] : items.filter((item) => shouldAutoLoadMedia(item.pubkey))
  if (!shown.length) return <HiddenMedia items={items} />

  const rest = shown.length - MAX_SHOWN
  return (
    <span className="cp-photos">
      {shown.slice(0, MAX_SHOWN).map((item, index) => {
        const key = `${item.url}-${index}`
        const kind = getMediaKind(item) ?? 'photo'
        if (kind === 'video' || kind === 'audio') return <Clip key={key} item={item} kind={kind} />
        if (kind === 'youtube') {
          return (
            <span key={key} className="cp-photo cp-clip">
              <img src={getYoutubePhoto(item.url)} alt={t('Video', { defaultValue: 'Video' })} />
              <IconPlay className="cp-play" aria-hidden />
            </span>
          )
        }
        return (
          <Image
            key={key}
            image={item}
            alt={item.alt || t('Photo', { defaultValue: 'Photo' })}
            classNames={{ wrapper: 'cp-photo' }}
          />
        )
      })}
      {rest > 0 && <span className="cp-rest">+{rest}</span>}
    </span>
  )
}

/** The first picture of a video, or the mark of a sound, with how long it takes. */
function Clip({ item, kind }: { item: TImetaInfo; kind: 'video' | 'audio' }) {
  const { t } = useTranslation()
  const ref = useRef<HTMLSpanElement>(null)
  const [isNear, setIsNear] = useState(false)
  const [length, setLength] = useState(0)
  // Some addresses end like a video and only hold sound, and some can't be read at all.
  const [hasPicture, setHasPicture] = useState(kind === 'video')
  const [isSound, setIsSound] = useState(kind === 'audio')

  useEffect(() => {
    if (!ref.current) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setIsNear(true)
        observer.disconnect()
      },
      { rootMargin: '300px' }
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  const Mark = isSound ? IconVoiceHigh : IconVideoClip
  return (
    <span
      ref={ref}
      className="cp-photo cp-clip"
      role="img"
      aria-label={
        item.alt ||
        (isSound ? t('Audio', { defaultValue: 'Audio' }) : t('Video', { defaultValue: 'Video' }))
      }
    >
      {isNear && (
        <video
          // Safari only draws the first picture when it is asked for a moment after the start.
          src={`${item.url}#t=0.1`}
          poster={item.poster}
          preload="metadata"
          muted
          playsInline
          tabIndex={-1}
          hidden={!hasPicture}
          onLoadedMetadata={({ currentTarget: video }) => {
            if (Number.isFinite(video.duration)) setLength(video.duration)
            if (!video.videoWidth) {
              setHasPicture(false)
              setIsSound(true)
            }
          }}
          onError={() => setHasPicture(!!item.poster)}
        />
      )}
      {hasPicture ? <IconPlay className="cp-play" /> : <Mark className="cp-mark" />}
      {length >= 1 && <span className="cp-length">{formatVideoTime(length)}</span>}
    </span>
  )
}

function HiddenMedia({ items }: { items: TImetaInfo[] }) {
  const { t } = useTranslation()
  const count = items.length
  const kinds = new Set<TMediaKind>(
    items.map((item) => {
      const kind = getMediaKind(item) ?? 'photo'
      return kind === 'youtube' ? 'video' : kind
    })
  )
  const kind = kinds.size === 1 ? [...kinds][0] : undefined
  const Icon = kind === 'video' ? IconVideoClip : kind === 'audio' ? IconVoiceHigh : IconImages1
  const label = () => {
    if (kind === 'photo') {
      return count > 1
        ? t('{{count}} photos', { count, defaultValue: '{{count}} photos' })
        : t('Photo', { defaultValue: 'Photo' })
    }
    if (kind === 'video') {
      return count > 1
        ? t('{{count}} videos', { count, defaultValue: '{{count}} videos' })
        : t('Video', { defaultValue: 'Video' })
    }
    return kind === 'audio' ? t('Audio', { defaultValue: 'Audio' }) : t('Media')
  }

  return (
    <span className="cp-hidden">
      <Icon size={17} aria-hidden />
      {label()}
    </span>
  )
}
