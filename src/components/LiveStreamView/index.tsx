import { cn } from '@/lib/utils'
import { Slider } from '@/components/ui/slider'
import { Textarea } from '@/components/ui/textarea'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import RelayFetchState from '@/components/RelayFetchState'
import { Event as NostrEvent } from 'nostr-tools'
import { ChatMessage } from './ChatMessage'
import { formatMediaTime } from './live-stream-view.utils'
import { useLiveStreamView } from './useLiveStreamView'

export default function LiveStreamView({
  naddr,
  initialEvent
}: {
  naddr?: string
  initialEvent?: NostrEvent
}) {
  const {
    chatContainerRef,
    chatMessages,
    currentParticipants,
    currentTime,
    decodedEvent,
    duration,
    hasDuration,
    image,
    isAboutOpen,
    isFullscreen,
    isInPopout,
    isLoading,
    isSending,
    isVideoMuted,
    isVideoPlaying,
    liveEvent,
    message,
    openPopoutPlayer,
    relayCount,
    retry,
    sendMessage,
    setIsAboutOpen,
    setMessage,
    showSlowLoading,
    showTimelineLabels,
    streamingUrl,
    status,
    summary,
    t,
    title,
    toggleFullscreen,
    toggleVideoMute,
    toggleVideoPlayback,
    videoContainerRef,
    videoRef,
    handleChatScroll,
    handleSeek,
    handleVideoDurationChange,
    handleVideoEnded,
    handleVideoLoadedMetadata,
    handleVideoPause,
    handleVideoPlay,
    handleVideoTimeUpdate,
    handleVideoVolumeChange
  } = useLiveStreamView({ naddr, initialEvent })

  if (isLoading) {
    return (
      <RelayFetchState
        mode={showSlowLoading ? 'slow' : 'loading'}
        relayCount={relayCount}
        onRetry={retry}
      />
    )
  }

  if (!liveEvent || !decodedEvent) {
    return <RelayFetchState mode="not-found" relayCount={relayCount} onRetry={retry} />
  }

  const isLive = status === 'live'

  return (
    <div className="q-live">
      <div className="q-live-main">
        <div ref={videoContainerRef} className="q-live-screen">
          {streamingUrl ? (
            <video
              ref={videoRef}
              src={streamingUrl}
              poster={image || undefined}
              autoPlay
              playsInline
              onClick={toggleVideoPlayback}
              onPlay={(event) => void handleVideoPlay(event.currentTarget)}
              onPause={handleVideoPause}
              onEnded={handleVideoEnded}
              onTimeUpdate={(event) => handleVideoTimeUpdate(event.currentTarget)}
              onLoadedMetadata={(event) => handleVideoLoadedMetadata(event.currentTarget)}
              onDurationChange={(event) => handleVideoDurationChange(event.currentTarget)}
              onVolumeChange={(event) => handleVideoVolumeChange(event.currentTarget)}
            />
          ) : image ? (
            <img src={image} alt="" />
          ) : null}
          {streamingUrl && (
            <div className="q-live-controls" data-paused={!isVideoPlaying}>
              <button type="button" onClick={toggleVideoPlayback}>
                {isVideoPlaying
                  ? t('Pause', { defaultValue: 'Pause' })
                  : t('Play', { defaultValue: 'Play' })}
              </button>
              <button type="button" onClick={toggleVideoMute}>
                {isVideoMuted
                  ? t('Sound on', { defaultValue: 'Sound on' })
                  : t('Mute sound', { defaultValue: 'Mute sound' })}
              </button>
              <div className="min-w-0 flex-1">
                {hasDuration && (
                  <Slider
                    aria-label={t('Position', { defaultValue: 'Position' })}
                    value={[Math.min(currentTime, duration)]}
                    max={duration}
                    step={1}
                    onValueChange={handleSeek}
                    hideThumb
                  />
                )}
              </div>
              {hasDuration && showTimelineLabels && (
                <span className="tabular-nums">
                  {formatMediaTime(currentTime)} / {formatMediaTime(duration)}
                </span>
              )}
              <button type="button" onClick={openPopoutPlayer} aria-pressed={isInPopout}>
                {t('Pop out', { defaultValue: 'Pop out' })}
              </button>
              <button type="button" onClick={toggleFullscreen}>
                {isFullscreen
                  ? t('Exit full screen', { defaultValue: 'Exit full screen' })
                  : t('Full screen', { defaultValue: 'Full screen' })}
              </button>
            </div>
          )}
        </div>

        {!streamingUrl && (
          <p className="mt-4 text-muted-foreground" role="status">
            {t('This stream has no video to show.', {
              defaultValue: 'This stream has no video to show.'
            })}
          </p>
        )}
        <h1 className="q-title mt-7">{title}</h1>
        <div className="q-by mt-4">
          <UserAvatar userId={liveEvent.pubkey} size="small" />
          <Username userId={liveEvent.pubkey} className="truncate" />
          <span>
            {isLive
              ? Number(currentParticipants) > 0
                ? t('Live, {{count}} watching', {
                    count: Number(currentParticipants),
                    defaultValue: 'Live, {{count}} watching'
                  })
                : t('Live now', { defaultValue: 'Live now' })
              : status === 'planned'
                ? t('Not started yet', { defaultValue: 'Not started yet' })
                : t('Ended', { defaultValue: 'Ended' })}
          </span>
        </div>
        {summary && (
          <p
            className={cn(
              'qr mt-5 whitespace-pre-wrap break-words',
              !isAboutOpen && 'line-clamp-3'
            )}
          >
            {summary}
          </p>
        )}
        {summary && summary.length > 220 && (
          <button
            type="button"
            className="q-word mt-2"
            onClick={() => setIsAboutOpen((previous) => !previous)}
          >
            {isAboutOpen
              ? t('Show less', { defaultValue: 'Show less' })
              : t('Show more', { defaultValue: 'Show more' })}
          </button>
        )}
      </div>

      <section className="q-live-chat" aria-label={t('Live Chat')}>
        <div ref={chatContainerRef} onScroll={handleChatScroll} className="q-live-messages">
          {chatMessages.map((msg) => (
            <ChatMessage key={msg.id} event={msg} />
          ))}
          {chatMessages.length === 0 && (
            <p className="text-muted-foreground">{t('No messages yet. Be the first to chat!')}</p>
          )}
        </div>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            sendMessage()
          }}
        >
          <Textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder={t('Say something', { defaultValue: 'Say something' })}
            aria-label={t('Say something', { defaultValue: 'Say something' })}
            className="max-h-24 min-h-11 resize-none"
            rows={1}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                sendMessage()
              }
            }}
          />
          <button type="submit" className="q-act" disabled={!message.trim() || isSending}>
            {t('Send', { defaultValue: 'Send' })}
          </button>
        </form>
      </section>
    </div>
  )
}
