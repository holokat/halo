import { Slider } from '@/components/ui/slider'
import { cn } from '@/lib/utils'
import mediaManager from '@/services/media-manager.service'
import { Event } from 'nostr-tools'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import ExternalLink from '../ExternalLink'
import Image from '../Image'

interface MusicTrackProps {
  event: Event
  className?: string
}

export default function MusicTrack({ event, className }: MusicTrackProps) {
  const { t } = useTranslation()
  const audioRef = useRef<HTMLAudioElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState(false)
  const seekTimeoutRef = useRef<NodeJS.Timeout>()
  const isSeeking = useRef(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Extract metadata from tags
  const getTag = (name: string) => event.tags.find((tag) => tag[0] === name)?.[1]

  const title = getTag('title') || 'Untitled Track'
  const url = getTag('url')
  const image = getTag('image')
  const artist = getTag('artist')
  const album = getTag('album')
  const released = getTag('released')
  const durationTag = getTag('duration')

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const updateTime = () => {
      if (!isSeeking.current) {
        setCurrentTime(audio.currentTime)
      }
    }
    const updateDuration = () => setDuration(audio.duration)
    const handleEnded = () => setIsPlaying(false)
    const handlePause = () => setIsPlaying(false)
    const handlePlay = () => setIsPlaying(true)

    audio.addEventListener('timeupdate', updateTime)
    audio.addEventListener('loadedmetadata', updateDuration)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('pause', handlePause)
    audio.addEventListener('play', handlePlay)

    return () => {
      audio.removeEventListener('timeupdate', updateTime)
      audio.removeEventListener('loadedmetadata', updateDuration)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('pause', handlePause)
      audio.removeEventListener('play', handlePlay)
    }
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    const container = containerRef.current

    if (!audio || !container) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          audio.pause()
        }
      },
      { threshold: 0.5 }
    )

    observer.observe(container)

    return () => {
      observer.unobserve(container)
    }
  }, [])

  const togglePlay = () => {
    const audio = audioRef.current
    if (!audio) return

    if (isPlaying) {
      audio.pause()
      setIsPlaying(false)
    } else {
      audio.play()
      setIsPlaying(true)
      mediaManager.play(audio)
    }
  }

  const handleSeek = (value: number[]) => {
    const audio = audioRef.current
    if (!audio) return

    isSeeking.current = true
    setCurrentTime(value[0])

    if (seekTimeoutRef.current) {
      clearTimeout(seekTimeoutRef.current)
    }

    seekTimeoutRef.current = setTimeout(() => {
      audio.currentTime = value[0]
      isSeeking.current = false
    }, 300)
  }

  if (!url) {
    return (
      <div className={cn('text-muted-foreground', className)}>
        {t('Invalid music track: missing audio URL')}
      </div>
    )
  }

  if (error) {
    return <ExternalLink url={url} />
  }

  return (
    <div ref={containerRef} className={className}>
      <audio ref={audioRef} src={url} preload="metadata" onError={() => setError(true)} />

      <div className="q-audio" onClick={(e) => e.stopPropagation()}>
        {image && image.trim() && (
          <Image
            image={{ url: image, pubkey: event.pubkey }}
            alt=""
            className="size-20 flex-none rounded-lg object-cover"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{title}</div>
          {(artist || album) && (
            <div className="truncate text-muted-foreground">
              {[artist, album, released?.split('-')[0]].filter(Boolean).join(', ')}
            </div>
          )}
          <Slider
            aria-label={t('Position', { defaultValue: 'Position' })}
            className="mt-2 h-4"
            value={[currentTime]}
            max={duration || 100}
            step={1}
            onValueChange={handleSeek}
            hideThumb
          />
          <div className="q-row mt-0">
            <button type="button" className="q-word" onClick={togglePlay}>
              {isPlaying
                ? t('Pause', { defaultValue: 'Pause' })
                : t('Play', { defaultValue: 'Play' })}
            </button>
            <span className="tabular-nums">
              {formatTime(currentTime)} / {formatTime(duration || parseInt(durationTag ?? ''))}
            </span>
            <button
              type="button"
              className="q-w"
              onClick={() =>
                mediaManager.playAudioBackground(url, audioRef.current?.currentTime || 0)
              }
            >
              {t('Keep playing while I read', { defaultValue: 'Keep playing while I read' })}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

const formatTime = (time: number) => {
  if (time === Infinity || isNaN(time)) {
    return '0:00'
  }
  const minutes = Math.floor(time / 60)
  const seconds = Math.floor(time % 60)
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}
