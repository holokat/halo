import '@/styles/video.css'
import { IconPlay } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconPlay'
import { cn } from '@/lib/utils'
import { MEDIA_STYLE } from '@/constants'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useMediaStyle } from '@/providers/MediaStyleProvider'
import { useUserPreferences } from '@/providers/UserPreferencesProvider'
import mediaManager from '@/services/media-manager.service'
import { YouTubePlayer } from '@/types/youtube'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import ExternalLink from '../ExternalLink'

export default function YoutubeEmbeddedPlayer({
  url,
  pubkey,
  className,
  mustLoad = false,
  isSingleMedia = true
}: {
  url: string
  pubkey?: string
  className?: string
  mustLoad?: boolean
  isSingleMedia?: boolean
}) {
  const { t } = useTranslation()
  const { shouldAutoLoadMedia } = useContentPolicy()
  const { mediaStyle } = useMediaStyle()
  const isFullWidth = mediaStyle === MEDIA_STYLE.FULL_WIDTH && isSingleMedia
  const { muteMedia, updateMuteMedia } = useUserPreferences()
  const [display, setDisplay] = useState(() => shouldAutoLoadMedia(pubkey))
  const { videoId, isShort } = useMemo(() => parseYoutubeUrl(url), [url])
  const [initSuccess, setInitSuccess] = useState(false)
  const [error, setError] = useState(false)
  // The player alone is over a megabyte, so a feed shows its picture until someone presses play.
  const [playing, setPlaying] = useState(mustLoad)
  const playerRef = useRef<YouTubePlayer | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const muteStateRef = useRef(muteMedia)

  useEffect(() => {
    const shouldLoad = shouldAutoLoadMedia(pubkey)
    setDisplay(shouldLoad)
  }, [shouldAutoLoadMedia, pubkey])

  useEffect(() => {
    if (!videoId || !playing || !containerRef.current || (!mustLoad && !display)) return

    if (!window.YT) {
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      document.body.appendChild(script)

      window.onYouTubeIframeAPIReady = () => {
        initPlayer()
      }
    } else {
      initPlayer()
    }

    let checkMutedInterval: NodeJS.Timeout | null = null
    function initPlayer() {
      try {
        if (!videoId || !containerRef.current || !window.YT.Player) return

        let currentMuteState = muteStateRef.current
        playerRef.current = new window.YT.Player(containerRef.current, {
          videoId: videoId,
          playerVars: {
            mute: currentMuteState ? 1 : 0,
            autoplay: mustLoad ? 0 : 1
          },
          events: {
            onStateChange: (event: any) => {
              if (event.data === window.YT.PlayerState.PLAYING) {
                mediaManager.play(playerRef.current)
              } else if (
                event.data === window.YT.PlayerState.PAUSED ||
                event.data === window.YT.PlayerState.ENDED
              ) {
                mediaManager.pause(playerRef.current)
              }
            },
            onReady: () => {
              setInitSuccess(true)
              checkMutedInterval = setInterval(() => {
                if (playerRef.current) {
                  const mute = playerRef.current.isMuted()
                  if (mute !== currentMuteState) {
                    currentMuteState = mute

                    if (mute !== muteStateRef.current) {
                      updateMuteMedia(currentMuteState)
                    }
                  } else if (muteStateRef.current !== mute) {
                    if (muteStateRef.current) {
                      playerRef.current.mute()
                    } else {
                      playerRef.current.unMute()
                    }
                  }
                }
              }, 200)
            },
            onError: () => setError(true)
          }
        })
      } catch (error) {
        console.error('Failed to initialize YouTube player:', error)
        setError(true)
        return
      }
    }

    return () => {
      if (playerRef.current) {
        playerRef.current.destroy()
      }
      if (checkMutedInterval) {
        clearInterval(checkMutedInterval)
        checkMutedInterval = null
      }
    }
  }, [videoId, display, mustLoad, playing])

  useEffect(() => {
    muteStateRef.current = muteMedia
  }, [muteMedia])

  useEffect(() => {
    const wrapper = wrapperRef.current

    if (!wrapper || !initSuccess) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        const player = playerRef.current
        if (!player) return

        if (
          !entry.isIntersecting &&
          [window.YT.PlayerState.PLAYING, window.YT.PlayerState.BUFFERING].includes(
            player.getPlayerState()
          )
        ) {
          mediaManager.pause(player)
        }
      },
      { threshold: 1 }
    )

    observer.observe(wrapper)

    return () => {
      observer.unobserve(wrapper)
    }
  }, [videoId, display, mustLoad, initSuccess])

  if (error) {
    return <ExternalLink url={url} />
  }

  if (!mustLoad && !display) {
    return (
      <div
        className="text-primary hover:underline truncate w-fit cursor-pointer"
        onClick={(e) => {
          e.stopPropagation()
          setDisplay(true)
        }}
      >
        [{t('Click to load YouTube video')}]
      </div>
    )
  }

  if (!videoId && !initSuccess) {
    return <ExternalLink url={url} />
  }

  return (
    <div
      ref={wrapperRef}
      className={cn(
        'rounded-lg border overflow-hidden',
        isFullWidth
          ? 'aspect-video w-full'
          : isShort
            ? 'aspect-[9/16] max-h-[80vh] sm:max-h-[60vh]'
            : 'aspect-video max-h-[60vh]',
        className
      )}
    >
      {playing ? (
        <div ref={containerRef} className="w-full h-full" />
      ) : (
        <button
          type="button"
          className="q-video-start v-press"
          aria-label={t('Play YouTube video', { defaultValue: 'Play YouTube video' })}
          onPointerEnter={warmUpPlayer}
          onClick={(e) => {
            e.stopPropagation()
            setPlaying(true)
          }}
        >
          <img
            src={`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`}
            alt=""
            loading="lazy"
            decoding="async"
          />
          <span className="v-halo">
            <IconPlay />
          </span>
        </button>
      )}
    </div>
  )
}

/** Open the connection while the pointer is on its way to Play. */
function warmUpPlayer() {
  if (document.querySelector('link[data-youtube]')) return
  const link = document.createElement('link')
  link.rel = 'preconnect'
  link.href = 'https://www.youtube.com'
  link.dataset.youtube = ''
  document.head.appendChild(link)
}

function parseYoutubeUrl(url: string) {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
    /youtube\.com\/watch\?.*v=([^&\n?#]+)/,
    /youtube\.com\/shorts\/([^&\n?#]+)/,
    /youtube\.com\/live\/([^&\n?#]+)/
  ]

  let videoId: string | null = null
  let isShort = false
  for (const [index, pattern] of patterns.entries()) {
    const match = url.match(pattern)
    if (match) {
      videoId = match[1].trim()
      isShort = index === 2 // Check if it's a short video
      break
    }
  }
  return { videoId, isShort }
}
