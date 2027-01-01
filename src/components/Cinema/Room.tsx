import Content from '@/components/Content'
import { FormattedTimestamp } from '@/components/FormattedTimestamp'
import Image from '@/components/Image'
import Margin from '@/components/Margin'
import NoteStats from '@/components/NoteStats'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import useModalRegistration from '@/hooks/useModalRegistration'
import { toNote } from '@/lib/link'
import { usePrimaryPage, useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { useReplyActions } from '@/providers/ReplyProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import replyPreview from '@/services/reply-preview.service'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import CinemaVideo from './CinemaVideo'
import Loupe from './Loupe'
import { makeStage, type TBox, type TStage, type TStageMode } from './stage'
import { closeCinema, reelsOnPage, type TCinemaPhoto, type TReel, type TShowing } from './store'

const keyOf = (reel: TReel) => reel.event?.id ?? reel.photos.map((photo) => photo.url).join()
/** Moving pictures cannot be painted on glass; they play in front of it. */
const isMoving = (photo: TCinemaPhoto) =>
  !!photo.video || /\.gif(\?|$)/i.test(photo.url) || photo.mimeType === 'image/gif'

const canScroll = (target: EventTarget | null, dy: number) => {
  for (let el = target as HTMLElement | null; el && el !== document.body; el = el.parentElement) {
    if (
      el.scrollHeight > el.clientHeight + 2 &&
      /auto|scroll/.test(getComputedStyle(el).overflowY)
    ) {
      if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0)
        return true
    }
  }
  return false
}

export default function Room({ showing }: { showing: NonNullable<TShowing> }) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const { push, currentIndex } = useSecondaryPage()
  const { display } = usePrimaryPage()
  const { pubkey, checkLogin } = useNostr()
  const { addReplies } = useReplyActions()
  const [{ reel, index }, setAt] = useState({ reel: showing.reel, index: showing.index })
  const [talking, setTalking] = useState(false)
  const [writing, setWriting] = useState(false)
  const [whole, setWhole] = useState(false)
  const [plain, setPlain] = useState(false)
  const [pane, setPane] = useState<{ box: TBox; full: boolean } | null>(null)
  const room = useRef<HTMLDivElement>(null)
  const glass = useRef<HTMLDivElement>(null)
  const stage = useRef<TStage | null>(null)
  const direction = useRef(1)
  const opened = useRef(false)
  const phone = useRef(isSmallScreen)
  phone.current = isSmallScreen
  const id = useMemo(() => `cinema-${Math.random().toString(36).slice(2)}`, [])

  // The notes with photos on the page behind, in the order they appear there.
  const reels = useMemo(() => {
    const found = reelsOnPage()
    return found.some((r) => keyOf(r) === keyOf(showing.reel)) ? found : [showing.reel]
  }, [showing.reel])
  const place = reels.findIndex((r) => keyOf(r) === keyOf(reel))
  const event = reel.event
  const photo = reel.photos[index]
  const many = reel.photos.length > 1
  const busy = talking || writing
  const hasWords = !!event || !!photo.caption

  useModalRegistration(id, true, closeCinema)
  useModalRegistration(`${id}-talk`, busy, () => {
    setTalking(false)
    setWriting(false)
  })
  useModalRegistration(`${id}-whole`, whole, () => setWhole(false))

  // Following a name or a link out of Cinema leaves it.
  // The first page opened over home also has index 0, so the page alone can't tell them apart.
  const placeOnPage = `${display}-${currentIndex}`
  const startPlace = useRef(placeOnPage)
  useEffect(() => {
    if (placeOnPage !== startPlace.current) closeCinema()
  }, [placeOnPage])

  // While Cinema is open the page behind it is out of reach.
  useEffect(() => {
    const root = document.getElementById('root')
    const before = document.body.style.overflow
    root?.setAttribute('inert', '')
    document.body.style.overflow = 'hidden'
    room.current?.focus({ preventScroll: true })
    return () => {
      root?.removeAttribute('inert')
      document.body.style.overflow = before
      showing.from?.focus({ preventScroll: true })
    }
  }, [showing.from])

  const boxFor = useCallback((): TBox => {
    const w = innerWidth
    const h = innerHeight
    if (phone.current) return { x: 0, y: 64, w, h: h * 0.56 - 64 }
    return { x: w * 0.345, y: 92, w: w * 0.375, h: h - 92 - 168 }
  }, [])

  useLayoutEffect(() => {
    if (!glass.current) return
    stage.current = makeStage(glass.current, boxFor, (box, full) => setPane({ box, full }))
    return () => {
      stage.current?.dispose()
      stage.current = null
    }
  }, [boxFor])

  // On a phone the conversation takes the whole screen, so the photo steps out of the way.
  const mode: TStageMode = busy ? (isSmallScreen ? 'none' : 'frame') : 'fill'
  const modeRef = useRef(mode)
  modeRef.current = mode

  useEffect(() => {
    const moving = isMoving(photo)
    setPlain(moving)
    if (!stage.current) {
      setPlain(true)
      return
    }
    let from: TBox | undefined
    if (!opened.current && showing.from?.isConnected) {
      const r = showing.from.getBoundingClientRect()
      if (r.width) from = { x: r.x, y: r.y, w: r.width, h: r.height }
    }
    opened.current = true
    if (photo.video) return
    void stage.current
      .show(photo.url, moving ? 'none' : modeRef.current, direction.current, from)
      .then((drawn) => {
        if (drawn === false) setPlain(true)
      })
  }, [photo, showing.from])

  useEffect(() => {
    if (!plain) stage.current?.mode(mode)
    stage.current?.glass(busy && isSmallScreen ? 1 : 0)
    stage.current?.foot(hasWords ? 1 : 0)
  }, [mode, plain, busy, isSmallScreen, hasWords])

  // Have the neighbours ready.
  useEffect(() => {
    for (const next of [
      reel.photos[index + 1],
      reel.photos[index - 1],
      reels[place + 1]?.photos[0]
    ]) {
      if (next && !isMoving(next)) stage.current?.preload(next.url)
    }
  }, [reel, index, reels, place])

  useEffect(() => {
    if (event) replyPreview.want(event.id, addReplies)
  }, [event, addReplies])

  const go = useCallback((next: TReel, nextIndex: number, to: number) => {
    direction.current = to
    setAt({ reel: next, index: nextIndex })
    setTalking(false)
    setWriting(false)
    setWhole(false)
  }, [])
  const jump = useCallback(
    (d: number) => {
      const next = reels[place + d]
      if (next) go(next, 0, d)
    },
    [reels, place, go]
  )
  const step = useCallback(
    (d: number) => {
      if (reel.photos[index + d]) return go(reel, index + d, d)
      const next = reels[place + d]
      if (next) go(next, d > 0 ? 0 : next.photos.length - 1, d)
    },
    [reel, index, reels, place, go]
  )
  const canStep = (d: number) => !!reel.photos[index + d] || !!reels[place + d]
  const back = useCallback(() => {
    if (whole) return setWhole(false)
    if (busy) {
      setTalking(false)
      setWriting(false)
      return
    }
    closeCinema()
  }, [whole, busy])

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      // A menu or the editor opened from here answers its own keys.
      if (document.querySelector('[role="menu"], [role="dialog"]:not(.c-room)')) return
      const target = e.target as HTMLElement
      if (target.closest?.('input, textarea, [contenteditable="true"], .v-track')) return
      const act = (name: string) =>
        room.current?.querySelector<HTMLButtonElement>(`.c-note [data-act="${name}"]`)?.click()
      const does: Record<string, () => void> = {
        Escape: back,
        ArrowRight: () => step(1),
        ArrowLeft: () => step(-1),
        ArrowDown: () => jump(1),
        ArrowUp: () => jump(-1),
        l: () => act('like'),
        r: () => act('reply'),
        f: () => setWhole((v) => !v)
      }
      if (e.key.startsWith('Arrow') && target.closest?.('.c-talk') && busy) return
      if (!does[e.key]) return
      e.preventDefault()
      e.stopPropagation()
      does[e.key]()
    }
    window.addEventListener('keydown', handleKey, true)
    return () => window.removeEventListener('keydown', handleKey, true)
  }, [back, step, jump, busy])

  // One push of a wheel or trackpad is one photo, however long its glide lasts.
  const wheel = useRef({ run: 0, quietAt: 0, last: 0 })
  const handleWheel = (e: React.WheelEvent) => {
    if (busy || whole || e.ctrlKey) return
    const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX
    if (canScroll(e.target, d)) return
    const now = performance.now()
    const w = wheel.current
    if (now - w.last > 160) w.run = 0
    w.last = now
    if (now < w.quietAt) return
    w.run += d
    if (Math.abs(w.run) > 40) {
      step(Math.sign(w.run))
      w.run = 0
      w.quietAt = now + 700
    }
  }

  const touch = useRef<{ x: number; y: number; target: EventTarget } | null>(null)
  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current
    touch.current = null
    if (!start || busy || whole) return
    const dx = e.changedTouches[0].clientX - start.x
    const dy = e.changedTouches[0].clientY - start.y
    if ((start.target as Element).closest?.('.c-strip')) return
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1)
    else if (Math.abs(dy) > 60 && !canScroll(start.target, -dy)) {
      if (dy > 0 && place <= 0) closeCinema()
      else jump(dy < 0 ? 1 : -1)
    }
  }

  // Words that only pointed at the photos are not worth repeating on top of them.
  const words = useMemo(() => {
    if (!event) return ''
    return reel.photos
      .reduce((text, p) => text.split(p.url).join(''), event.content)
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }, [event, reel])
  const wordsEvent = useMemo(
    () => (event ? { ...event, content: words } : undefined),
    [event, words]
  )
  const size = words.length <= 90 ? 'l' : words.length <= 200 ? 'm' : 's'
  const framed = plain || (pane ? !pane.full : true)

  return createPortal(
    <div
      ref={room}
      className="c-room dark"
      role="dialog"
      aria-modal="true"
      aria-label={
        many
          ? t('Photo {{n}} of {{count}}', {
              n: index + 1,
              count: reel.photos.length,
              defaultValue: 'Photo {{n}} of {{count}}'
            })
          : t('Photo', { defaultValue: 'Photo' })
      }
      tabIndex={-1}
      data-busy={busy}
      data-whole={whole}
      data-many={many}
      data-framed={framed}
      onClick={(e) => e.stopPropagation()}
      onWheel={handleWheel}
      onTouchStart={(e) => {
        touch.current =
          e.touches.length === 1
            ? { x: e.touches[0].clientX, y: e.touches[0].clientY, target: e.target }
            : null
      }}
      onTouchEnd={handleTouchEnd}
    >
      <div ref={glass} className="c-glass" aria-hidden="true" />

      {plain ? (
        <div className="c-plain" key={photo.url}>
          {photo.video ? (
            <CinemaVideo src={photo.url} />
          ) : (
            <button
              type="button"
              aria-label={t('See the whole photo', { defaultValue: 'See the whole photo' })}
              onClick={() => (busy ? back() : setWhole(true))}
            >
              <Image
                image={photo}
                loading="eager"
                className="h-full w-full object-contain"
                classNames={{ wrapper: 'h-full w-full', errorPlaceholder: 'bg-transparent' }}
              />
            </button>
          )}
        </div>
      ) : (
        pane && (
          <button
            type="button"
            className="c-photo"
            aria-label={
              busy
                ? t('Back to the photo', { defaultValue: 'Back to the photo' })
                : t('See the whole photo', { defaultValue: 'See the whole photo' })
            }
            style={{ left: pane.box.x, top: pane.box.y, width: pane.box.w, height: pane.box.h }}
            onClick={() => (busy ? back() : setWhole(true))}
          />
        )
      )}

      <div className="c-top">
        <span role="status">
          {many &&
            t('{{n}} of {{count}}', {
              n: index + 1,
              count: reel.photos.length,
              defaultValue: '{{n}} of {{count}}'
            })}
        </span>
        <div className="q-row">
          {photo.link && (
            <a className="q-w" href={photo.link} target="_blank" rel="noreferrer noopener">
              {t('Visit link', { defaultValue: 'Visit link' })}
            </a>
          )}
          {event && (
            <button
              type="button"
              className="q-w"
              onClick={() => {
                closeCinema()
                push(toNote(event))
              }}
            >
              {t('Open note', { defaultValue: 'Open note' })}
            </button>
          )}
          <button type="button" className="q-w" data-on="true" onClick={back}>
            {busy ? t('Back to the photo', { defaultValue: 'Back to the photo' }) : t('Close')}
          </button>
        </div>
      </div>

      {event ? (
        <article className="c-note" key={event.id} data-size={size}>
          <div className="c-who">
            <UserAvatar userId={event.pubkey} className="size-[--f]" />
            <Username userId={event.pubkey} className="truncate" />
            <FormattedTimestamp timestamp={event.created_at} short className="c-soft" />
          </div>
          {!!words && (
            <div className="c-words">
              <Content event={wordsEvent} />
            </div>
          )}
          <NoteStats
            event={event}
            always
            small={isSmallScreen}
            fetchIfNotExisting
            repliesOpen={talking}
            onReply={(hasReplies) => {
              // Without an account the replies can still be read.
              if (hasReplies && !talking) {
                setTalking(true)
                if (!pubkey) return
              }
              void checkLogin(() => setWriting(true))
            }}
          />
        </article>
      ) : (
        photo.caption && (
          <article
            className="c-note"
            key={photo.url}
            data-size={photo.caption.length < 90 ? 'l' : 'm'}
          >
            <p className="c-words">{photo.caption}</p>
          </article>
        )
      )}

      {event && (!isSmallScreen || busy) && (
        <div className="c-talk" key={`talk-${event.id}`}>
          <Margin
            event={event}
            open={talking}
            setOpen={setTalking}
            writing={writing}
            setWriting={setWriting}
            roomFor={3}
          />
        </div>
      )}

      <div className="c-foot">
        {many ? (
          <div className="c-strip">
            {reel.photos.map((p, i) => (
              <button
                key={`${p.url}-${i}`}
                type="button"
                aria-label={t('Photo {{n}} of {{count}}', {
                  n: i + 1,
                  count: reel.photos.length,
                  defaultValue: 'Photo {{n}} of {{count}}'
                })}
                aria-current={i === index}
                ref={(el) => {
                  if (i === index) el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                }}
                onClick={() => i !== index && go(reel, i, i > index ? 1 : -1)}
              >
                {p.video ? (
                  <video src={p.url} preload="metadata" muted />
                ) : (
                  <img src={p.url} alt="" loading="lazy" />
                )}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        <div className="q-row">
          {reels[place - 1] && (
            <button type="button" className="q-w" onClick={() => jump(-1)}>
              {t('Previous note', { defaultValue: 'Previous note' })}
            </button>
          )}
          {reels[place + 1] && (
            <button type="button" className="q-w" onClick={() => jump(1)}>
              {t('Next note', { defaultValue: 'Next note' })}
            </button>
          )}
        </div>
      </div>

      {!busy &&
        ([-1, 1] as const).map(
          (d) =>
            canStep(d) && (
              <button
                key={d}
                type="button"
                className="c-step"
                data-side={d}
                aria-label={
                  d < 0
                    ? t('Previous photo', { defaultValue: 'Previous photo' })
                    : t('Next photo', { defaultValue: 'Next photo' })
                }
                onClick={() => step(d)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d={d < 0 ? 'M15 4 7 12l8 8' : 'm9 4 8 8-8 8'} />
                </svg>
              </button>
            )
        )}

      {whole && !photo.video && (
        <Loupe key={`whole-${photo.url}`} photo={photo} onClose={() => setWhole(false)} />
      )}
    </div>,
    document.body
  )
}
