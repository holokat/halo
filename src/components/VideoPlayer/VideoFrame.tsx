import { cn } from '@/lib/utils'
import mediaManager from '@/services/media-manager.service'
import '@/styles/video.css'
import { IconArrowRotateCounterClockwise } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowRotateCounterClockwise'
import { IconFullScreen } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconFullScreen'
import { IconMinimize } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconMinimize'
import { IconPictureInPicture } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPictureInPicture'
import { IconVolumeFull } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconVolumeFull'
import { IconVolumeOff } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconVolumeOff'
import { IconPause } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconPause'
import { IconPlay } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconPlay'
import {
  CSSProperties,
  KeyboardEvent,
  PointerEvent,
  ReactNode,
  RefObject,
  useCallback,
  useEffect,
  useRef,
  useState
} from 'react'
import { useTranslation } from 'react-i18next'

const HIDE_AFTER_MS = 2200
const DOUBLE_TAP_MS = 280
const SKIP_SECONDS = 10
const SPEEDS = [1, 1.25, 1.5, 2, 0.75]

type TFullscreenVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void }

export function formatVideoTime(seconds: number) {
  const value = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0
  const hours = Math.floor(value / 3600)
  const minutes = Math.floor((value % 3600) / 60)
  const rest = String(value % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`
}

/** Halo's own controls around a video: a halo to press, and a bar that leaves when you watch. */
export default function VideoFrame({
  videoRef,
  bare = false,
  small = false,
  className,
  children
}: {
  videoRef: RefObject<HTMLVideoElement>
  /** Short loops play like a GIF, with nothing to control. */
  bare?: boolean
  small?: boolean
  className?: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  const frame = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLDivElement>(null)
  const hideTimer = useRef(0)
  const tap = useRef({ at: 0, timer: 0 })
  const [playing, setPlaying] = useState(false)
  const [started, setStarted] = useState(false)
  const [ended, setEnded] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [muted, setMuted] = useState(false)
  const [volume, setVolume] = useState(1)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [loaded, setLoaded] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [full, setFull] = useState(false)
  const [active, setActive] = useState(false)
  const [skipped, setSkipped] = useState<{ side: 'back' | 'on'; key: number }>()
  const [aim, setAim] = useState<number | null>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video || bare) return
    const sync = () => {
      setPlaying(!video.paused)
      setEnded(video.ended)
      setMuted(video.muted || video.volume === 0)
      setVolume(video.volume)
      setDuration(Number.isFinite(video.duration) ? video.duration : 0)
      setSpeed(video.playbackRate)
      if (!video.paused || video.currentTime > 0) setStarted(true)
    }
    const tick = () => {
      setTime(video.currentTime)
      const { buffered } = video
      for (let i = 0; i < buffered.length; i++) {
        if (buffered.start(i) <= video.currentTime + 0.5) setLoaded(buffered.end(i))
      }
    }
    const stall = () => setWaiting(true)
    const go = () => setWaiting(false)
    const states = ['play', 'pause', 'ended', 'volumechange', 'ratechange', 'loadedmetadata']
    const ticks = ['timeupdate', 'progress', 'seeking', 'loadedmetadata']
    const moving = ['playing', 'canplay', 'pause', 'seeked']
    states.forEach((type) => video.addEventListener(type, sync))
    ticks.forEach((type) => video.addEventListener(type, tick))
    moving.forEach((type) => video.addEventListener(type, go))
    video.addEventListener('waiting', stall)
    sync()
    tick()

    // The line moves with the picture instead of four times a second.
    let frameId = 0
    const draw = () => {
      if (video.duration) {
        line.current?.style.setProperty('--at', String(video.currentTime / video.duration))
      }
      frameId = video.paused ? 0 : requestAnimationFrame(draw)
    }
    const startDrawing = () => {
      if (!frameId) frameId = requestAnimationFrame(draw)
    }
    ;['play', 'seeking', 'loadedmetadata'].forEach((type) =>
      video.addEventListener(type, startDrawing)
    )
    startDrawing()

    return () => {
      cancelAnimationFrame(frameId)
      states.forEach((type) => video.removeEventListener(type, sync))
      ticks.forEach((type) => video.removeEventListener(type, tick))
      moving.forEach((type) => video.removeEventListener(type, go))
      video.removeEventListener('waiting', stall)
      ;['play', 'seeking', 'loadedmetadata'].forEach((type) =>
        video.removeEventListener(type, startDrawing)
      )
    }
  }, [bare, videoRef])

  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === frame.current)
    document.addEventListener('fullscreenchange', change)
    return () => document.removeEventListener('fullscreenchange', change)
  }, [])

  const wake = useCallback(() => {
    setActive(true)
    window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => {
      // Somebody using the keyboard still needs the button they are on.
      if (!frame.current?.querySelector('[data-v-bar] :focus-visible')) setActive(false)
    }, HIDE_AFTER_MS)
  }, [])
  useEffect(
    () => () => {
      window.clearTimeout(hideTimer.current)
      window.clearTimeout(tap.current.timer)
    },
    []
  )

  const toggle = useCallback(() => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) void mediaManager.play(video)
    else video.pause()
  }, [videoRef])

  const seek = useCallback(
    (to: number) => {
      const video = videoRef.current
      if (!video || !Number.isFinite(video.duration)) return
      video.currentTime = Math.max(0, Math.min(video.duration, to))
      setTime(video.currentTime)
    },
    [videoRef]
  )

  const skip = (seconds: number) => {
    const video = videoRef.current
    if (!video) return
    seek(video.currentTime + seconds)
    setSkipped({ side: seconds < 0 ? 'back' : 'on', key: Date.now() })
  }

  const toggleSound = () => {
    const video = videoRef.current
    if (!video) return
    const isSilent = video.muted || video.volume === 0
    if (isSilent && video.volume === 0) video.volume = 0.6
    video.muted = !isSilent
  }

  const changeVolume = (next: number) => {
    const video = videoRef.current
    if (!video) return
    video.volume = Math.max(0, Math.min(1, next))
    video.muted = video.volume === 0
  }

  const toggleFull = () => {
    const video = videoRef.current as TFullscreenVideo | null
    if (document.fullscreenElement) void document.exitFullscreen()
    else if (frame.current?.requestFullscreen) {
      void frame.current.requestFullscreen().catch(() => undefined)
    }
    // An iPhone only lets the video itself fill the screen, in its own player.
    else video?.webkitEnterFullscreen?.()
  }

  const toggleFloating = () => {
    const video = videoRef.current
    if (document.pictureInPictureElement) void document.exitPictureInPicture()
    else void video?.requestPictureInPicture?.().catch(() => undefined)
  }

  /** A click plays or pauses. A finger first brings the bar back, and twice at a side skips. */
  const press = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    const box = event.currentTarget.getBoundingClientRect()
    const isTouch = event.pointerType === 'touch'
    const place = (event.clientX - box.left) / box.width
    const isSecond = event.timeStamp - tap.current.at < DOUBLE_TAP_MS
    tap.current.at = isSecond ? 0 : event.timeStamp
    window.clearTimeout(tap.current.timer)

    if (isSecond) {
      if (isTouch && place < 0.35) return skip(-SKIP_SECONDS)
      if (isTouch && place > 0.65) return skip(SKIP_SECONDS)
      if (!isTouch) toggle()
      return toggleFull()
    }
    const wasAwake = active || !playing
    wake()
    if (!isTouch) return toggle()
    if (wasAwake) tap.current.timer = window.setTimeout(toggle, DOUBLE_TAP_MS)
  }

  const handleKey = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const isOnButton = (event.target as HTMLElement).closest('[data-v-bar] button')
    const actions: Record<string, () => void> = {
      k: toggle,
      m: toggleSound,
      f: toggleFull,
      ArrowLeft: () => skip(-5),
      ArrowRight: () => skip(5),
      ...(isOnButton ? {} : { ' ': toggle, Enter: toggle })
    }
    const act = actions[event.key]
    if (!act) return
    event.preventDefault()
    event.stopPropagation()
    wake()
    act()
  }

  if (bare || small) {
    return (
      <div className={cn('v', className)} data-small={small} onClick={(e) => e.stopPropagation()}>
        {children}
        {small && !bare && !playing && (
          <button
            type="button"
            className="v-press"
            aria-label={t('Play', { defaultValue: 'Play' })}
            onClick={toggle}
          >
            <span className="v-halo">
              <IconPlay />
            </span>
          </button>
        )}
      </div>
    )
  }

  const shown = started && (active || !playing || aim !== null)
  const canFloat = typeof document !== 'undefined' && document.pictureInPictureEnabled
  const playLabel = playing
    ? t('Pause', { defaultValue: 'Pause' })
    : t('Play', { defaultValue: 'Play' })
  const soundLabel = muted
    ? t('Turn sound on', { defaultValue: 'Turn sound on' })
    : t('Turn sound off', { defaultValue: 'Turn sound off' })

  return (
    <div
      ref={frame}
      className={cn('v', className)}
      data-shown={shown}
      data-playing={playing}
      data-full={full}
      onClick={(e) => e.stopPropagation()}
      onPointerMove={(e) => e.pointerType !== 'touch' && wake()}
      onPointerLeave={(e) => e.pointerType !== 'touch' && setActive(false)}
      onFocus={wake}
      onBlur={wake}
      onKeyDown={handleKey}
    >
      {children}
      <button type="button" className="v-press" aria-label={playLabel} onPointerUp={press}>
        {waiting && playing ? (
          <svg className="v-wait" viewBox="0 0 80 80" aria-hidden>
            <circle cx={40} cy={40} r={33} />
          </svg>
        ) : (
          <span className="v-halo" data-gone={playing}>
            {ended ? <IconArrowRotateCounterClockwise /> : playing ? <IconPause /> : <IconPlay />}
          </span>
        )}
      </button>
      {skipped && (
        <span key={skipped.key} className="v-skip" data-side={skipped.side} aria-hidden>
          {skipped.side === 'back' ? '−' : '+'}
          {SKIP_SECONDS}
        </span>
      )}

      {!started && duration > 0 && <span className="v-length">{formatVideoTime(duration)}</span>}
      {playing && muted && !shown && (
        <button type="button" className="v-loud" onClick={toggleSound} aria-label={soundLabel}>
          <IconVolumeOff />
        </button>
      )}

      <div className="v-bar" data-v-bar {...(shown ? {} : { inert: '' })}>
        <button type="button" onClick={toggle} aria-label={playLabel} title={playLabel}>
          {ended ? <IconArrowRotateCounterClockwise /> : playing ? <IconPause /> : <IconPlay />}
        </button>
        <span className="v-time">{formatVideoTime(aim ?? time)}</span>
        <div ref={line} className="v-track-wrap">
          <Track
            label={t('Where you are in the video', { defaultValue: 'Where you are in the video' })}
            value={duration ? time / duration : 0}
            loaded={duration ? loaded / duration : 0}
            text={`${formatVideoTime(time)} / ${formatVideoTime(duration)}`}
            bubble={(at) => formatVideoTime(at * duration)}
            onAim={(at) => setAim(at === null ? null : at * duration)}
            onPick={(at) => seek(at * duration)}
          />
        </div>
        <span className="v-time v-total">{formatVideoTime(duration)}</span>
        <button
          type="button"
          className="v-speed"
          onClick={() => {
            const video = videoRef.current
            if (video) video.playbackRate = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]
          }}
          aria-label={t('Speed {{speed}}', { speed, defaultValue: 'Speed {{speed}}' })}
          title={t('Speed', { defaultValue: 'Speed' })}
        >
          {speed}×
        </button>
        <div className="v-sound">
          <button type="button" onClick={toggleSound} aria-label={soundLabel} title={soundLabel}>
            {muted ? <IconVolumeOff /> : <IconVolumeFull />}
          </button>
          <div>
            <Track
              label={t('Volume', { defaultValue: 'Volume' })}
              value={muted ? 0 : volume}
              text={`${Math.round((muted ? 0 : volume) * 100)}%`}
              onPick={changeVolume}
              live
            />
          </div>
        </div>
        {canFloat && (
          <button
            type="button"
            className="v-float"
            onClick={toggleFloating}
            aria-label={t('Keep watching in a small window', {
              defaultValue: 'Keep watching in a small window'
            })}
            title={t('Small window', { defaultValue: 'Small window' })}
          >
            <IconPictureInPicture />
          </button>
        )}
        <button
          type="button"
          onClick={toggleFull}
          aria-label={t('Full screen', { defaultValue: 'Full screen' })}
          title={t('Full screen', { defaultValue: 'Full screen' })}
        >
          {full ? <IconMinimize /> : <IconFullScreen />}
        </button>
      </div>
      {started && !shown && duration > 0 && (
        <i
          className="v-thread"
          style={{ transform: `scaleX(${time / duration})` } as CSSProperties}
          aria-hidden
        />
      )}
    </div>
  )
}

/** A line you can press or drag along. */
function Track({
  label,
  value,
  loaded = 0,
  text,
  bubble,
  live,
  onAim,
  onPick
}: {
  label: string
  value: number
  loaded?: number
  text: string
  bubble?: (at: number) => string
  /** Apply while dragging, instead of when letting go. */
  live?: boolean
  onAim?: (at: number | null) => void
  onPick: (at: number) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [drag, setDrag] = useState<number | null>(null)

  const where = (event: PointerEvent) => {
    const box = ref.current!.getBoundingClientRect()
    return Math.max(0, Math.min(1, (event.clientX - box.left) / box.width))
  }
  const finish = (event: PointerEvent) => {
    if (drag === null) return
    if (event.type === 'pointerup') onPick(where(event))
    setDrag(null)
    onAim?.(null)
  }
  const at = drag ?? hover

  return (
    <div
      ref={ref}
      className="v-track"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      aria-valuetext={text}
      data-drag={drag !== null}
      style={{ '--to': drag ?? value, '--loaded': loaded, '--hover': at ?? 0 } as CSSProperties}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture(event.pointerId)
        const next = where(event)
        setDrag(next)
        onAim?.(next)
        if (live) onPick(next)
      }}
      onPointerMove={(event) => {
        const next = where(event)
        if (drag !== null) {
          setDrag(next)
          onAim?.(next)
          if (live) onPick(next)
        } else if (event.pointerType !== 'touch') setHover(next)
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
      onPointerLeave={() => setHover(null)}
      onKeyDown={(event) => {
        // The video's own keys already move through it.
        if (!live || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key))
          return
        event.preventDefault()
        event.stopPropagation()
        onPick(value + (['ArrowRight', 'ArrowUp'].includes(event.key) ? 0.1 : -0.1))
      }}
    >
      <i />
      {bubble && at !== null && <span>{bubble(at)}</span>}
    </div>
  )
}
