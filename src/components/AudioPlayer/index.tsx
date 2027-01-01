import { Slider } from '@/components/ui/slider'
import { cn } from '@/lib/utils'
import mediaManager from '@/services/media-manager.service'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import ExternalLink from '../ExternalLink'

interface AudioPlayerProps {
  src: string
  autoPlay?: boolean
  startTime?: number
  isMinimized?: boolean
  className?: string
}

export default function AudioPlayer({
  src,
  autoPlay = false,
  startTime,
  isMinimized = false,
  className
}: AudioPlayerProps) {
  const { t } = useTranslation()
  const audioRef = useRef<HTMLAudioElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isMuted, setIsMuted] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    setError(false)
    setIsPlaying(false)
    setCurrentTime(0)
    setDuration(0)
  }, [src])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    const syncStartTime = () => {
      if (startTime === undefined) return
      if (!Number.isFinite(startTime) || startTime < 0) {
        audio.currentTime = 0
        return
      }

      const maxTime = Number.isFinite(audio.duration) ? audio.duration : startTime
      const nextTime = Math.min(startTime, maxTime)
      audio.currentTime = nextTime
      setCurrentTime(nextTime)
    }

    const handlePlay = () => setIsPlaying(true)
    const handlePause = () => setIsPlaying(false)
    const handleEnded = () => {
      setIsPlaying(false)
      if (isMinimized) {
        mediaManager.stopAudioBackground()
      }
    }
    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime)
    }
    const handleLoadedMetadata = () => {
      setDuration(Number.isFinite(audio.duration) ? audio.duration : 0)
      syncStartTime()
    }
    const handleVolumeChange = () => {
      setIsMuted(audio.muted || audio.volume === 0)
    }

    audio.addEventListener('play', handlePlay)
    audio.addEventListener('pause', handlePause)
    audio.addEventListener('ended', handleEnded)
    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('loadedmetadata', handleLoadedMetadata)
    audio.addEventListener('volumechange', handleVolumeChange)

    if (startTime !== undefined && audio.readyState >= 1) {
      syncStartTime()
    }

    if (autoPlay) {
      void mediaManager.play(audio)
    }

    return () => {
      audio.removeEventListener('play', handlePlay)
      audio.removeEventListener('pause', handlePause)
      audio.removeEventListener('ended', handleEnded)
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata)
      audio.removeEventListener('volumechange', handleVolumeChange)
      mediaManager.pause(audio)
    }
  }, [autoPlay, isMinimized, startTime, src])

  useEffect(() => {
    const audio = audioRef.current
    const container = containerRef.current

    if (!audio || !container || isMinimized) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          mediaManager.pause(audio)
        }
      },
      { threshold: 0.1 }
    )

    observer.observe(container)

    return () => {
      observer.disconnect()
    }
  }, [isMinimized])

  const handleMoveToBackground = () => {
    mediaManager.playAudioBackground(src, audioRef.current?.currentTime || 0)
    mediaManager.pause(audioRef.current)
  }

  const handleTogglePlay = async () => {
    const audio = audioRef.current
    if (!audio) return

    if (audio.paused) {
      await mediaManager.play(audio)
    } else {
      mediaManager.pause(audio)
    }
  }

  const handleSeek = (value: number[]) => {
    const audio = audioRef.current
    const nextTime = value[0] ?? 0
    setCurrentTime(nextTime)
    if (!audio) return
    audio.currentTime = nextTime
  }

  const handleToggleMute = () => {
    const audio = audioRef.current
    if (!audio) return
    audio.muted = !audio.muted
    setIsMuted(audio.muted)
  }

  if (error) {
    return <ExternalLink url={src} />
  }

  return (
    <div
      ref={containerRef}
      className={cn('q-audio', className)}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={(event) => event.stopPropagation()}
    >
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        playsInline
        className="hidden"
        onError={() => setError(true)}
      />
      <button type="button" className="q-word flex-none" onClick={handleTogglePlay}>
        {isPlaying ? t('Pause', { defaultValue: 'Pause' }) : t('Play', { defaultValue: 'Play' })}
      </button>
      <Slider
        aria-label={t('Position', { defaultValue: 'Position' })}
        className="h-6 min-w-16 flex-1"
        value={[currentTime]}
        max={Math.max(duration, 1)}
        step={0.1}
        onValueChange={handleSeek}
        hideThumb
      />
      <span className="flex-none tabular-nums text-muted-foreground">
        {formatTime(currentTime)} / {formatTime(duration)}
      </span>
      <button
        type="button"
        className="q-w flex-none"
        data-on={isMuted}
        aria-pressed={isMuted}
        onClick={handleToggleMute}
      >
        {t('Mute sound', { defaultValue: 'Mute sound' })}
      </button>
      {isMinimized ? (
        <button
          type="button"
          className="q-w flex-none"
          onClick={() => mediaManager.stopAudioBackground()}
        >
          {t('Close')}
        </button>
      ) : (
        <button type="button" className="q-w flex-none" onClick={handleMoveToBackground}>
          {t('Keep playing', { defaultValue: 'Keep playing' })}
        </button>
      )}
    </div>
  )
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00'
  }

  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = Math.floor(seconds % 60)
  return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
}
