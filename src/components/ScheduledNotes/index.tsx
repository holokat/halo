import Content from '@/components/Content'
import PostEditor from '@/components/PostEditor'
import ImagePreview from '@/components/PostEditor/ImagePreview'
import { openScheduledPost } from '@/components/PostEditor/post-content/scheduled'
import PostSchedulePopover from '@/components/PostEditor/PostSchedulePopover'
import { SimpleUsername } from '@/components/Username'
import { useScheduledPosts } from '@/hooks/useScheduledPosts'
import { createFakeEvent } from '@/lib/event'
import { isCalm } from '@/lib/joy'
import { useNostr } from '@/providers/NostrProvider'
import scheduledPostsService, {
  getScheduledPostRetryDelaySeconds,
  type TScheduledPost
} from '@/services/scheduled-posts.service'
import '@/styles/scheduled.css'
import { IconBubble3 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBubble3'
import { IconChart3 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconChart3'
import { IconClock } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconClock'
import { IconFeather } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconFeather'
import { IconPaperPlaneTopRight } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPaperPlaneTopRight'
import { IconTrashCan } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconTrashCan'
import dayjs from 'dayjs'
import { CSSProperties, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

const MINUTE = 60
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

const getSendTime = (post: TScheduledPost) =>
  post.lastAttemptAt
    ? Math.max(
        post.scheduledFor,
        post.lastAttemptAt + getScheduledPostRetryDelaySeconds(post.attempts)
      )
    : post.scheduledFor

/** The largest unit that says it best: 3 days, 14 hours, 42 minutes, 20 seconds. */
function measure(seconds: number): [number, 'day' | 'hour' | 'minute' | 'second'] {
  const wait = Math.max(0, seconds)
  if (wait >= 2 * DAY) return [Math.round(wait / DAY), 'day']
  if (wait >= 1.5 * HOUR) return [Math.round(wait / HOUR), 'hour']
  if (wait >= 1.5 * MINUTE) return [Math.round(wait / MINUTE), 'minute']
  return [wait, 'second']
}

/** Everything you wrote for later, in the order it goes out. */
export default function ScheduledNotes() {
  const { t, i18n } = useTranslation()
  const { pubkey, checkLogin } = useNostr()
  const posts = useScheduledPosts()
  const [now, setNow] = useState(() => dayjs().unix())
  const [editing, setEditing] = useState<TScheduledPost>()
  const [writing, setWriting] = useState(false)
  const next = posts.length ? Math.min(...posts.map(getSendTime)) : undefined

  // The last hour is counted down by the second.
  const isClose = next !== undefined && next - now < HOUR
  useEffect(() => {
    setNow(dayjs().unix())
    const interval = setInterval(() => setNow(dayjs().unix()), isClose ? 1000 : 10_000)
    return () => clearInterval(interval)
  }, [isClose, posts])

  const days = useMemo(() => {
    const groups = new Map<string, TScheduledPost[]>()
    for (const post of posts) {
      const day = dayjs.unix(post.scheduledFor).format('YYYY-MM-DD')
      groups.set(day, [...(groups.get(day) ?? []), post])
    }
    return [...groups]
  }, [posts])

  const nameDay = (day: string) => {
    const distance = dayjs(day).diff(dayjs.unix(now).startOf('day'), 'day')
    if (distance === 0 || distance === 1) {
      const name = new Intl.RelativeTimeFormat(i18n.language, { numeric: 'auto' }).format(
        distance,
        'day'
      )
      return name.charAt(0).toLocaleUpperCase(i18n.language) + name.slice(1)
    }
    return new Intl.DateTimeFormat(i18n.language, {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    }).format(dayjs(day).toDate())
  }

  if (!posts.length) {
    return (
      <div className="l-empty">
        <span className="l-halo" aria-hidden>
          <IconClock />
        </span>
        <p>
          {t('Nothing is waiting. Write a note and press the clock to pick when it goes out.', {
            defaultValue:
              'Nothing is waiting. Write a note and press the clock to pick when it goes out.'
          })}
        </p>
        <button
          type="button"
          className="q-act"
          onClick={() => void checkLogin(() => setWriting(true))}
        >
          <IconFeather />
          {t('Write a note', { defaultValue: 'Write a note' })}
        </button>
        <PostEditor open={writing} setOpen={setWriting} />
      </div>
    )
  }

  const [nextCount, nextUnit] = measure(next! - now)

  return (
    <div className="l-page">
      <p className="l-next">
        {next! > now
          ? t('The next one goes out {{when}}.', {
              when: new Intl.RelativeTimeFormat(i18n.language).format(nextCount, nextUnit),
              defaultValue: 'The next one goes out {{when}}.'
            })
          : t('The next one is going out now.', { defaultValue: 'The next one is going out now.' })}
      </p>
      {days.map(([day, dayPosts]) => (
        <section key={day}>
          <h2>{nameDay(day)}</h2>
          {dayPosts.map((post) => (
            <ScheduledNote
              key={post.id}
              post={post}
              place={posts.indexOf(post)}
              pubkey={pubkey}
              now={now}
              onEdit={() => {
                openScheduledPost(post)
                setEditing(post)
              }}
            />
          ))}
        </section>
      ))}
      <p className="l-how">
        {t(
          'They go out from this browser while you are logged in to this account. If Halo is closed then, they go out when you come back.',
          {
            defaultValue:
              'They go out from this browser while you are logged in to this account. If Halo is closed then, they go out when you come back.'
          }
        )}
      </p>
      <PostEditor
        key={editing?.id}
        open={!!editing}
        setOpen={(open) => !open && setEditing(undefined)}
        parentEvent={editing?.payload.parentEvent}
        scheduledPost={editing}
      />
    </div>
  )
}

function ScheduledNote({
  post,
  place,
  pubkey,
  now,
  onEdit
}: {
  post: TScheduledPost
  place: number
  pubkey: string | null
  now: number
  onEdit: () => void
}) {
  const { t, i18n } = useTranslation()
  const card = useRef<HTMLElement>(null)
  const { payload, scheduledFor, createdAt } = post
  const sendTime = getSendTime(post)
  const wait = sendTime - now
  const [count, unit] = measure(wait)
  const done = Math.max(0.03, Math.min(1, (now - createdAt) / Math.max(1, sendTime - createdAt)))
  const event = useMemo(
    () =>
      payload.text.trim()
        ? { ...createFakeEvent({ content: payload.text }), pubkey: pubkey ?? '' }
        : undefined,
    [payload.text, pubkey]
  )
  const options = payload.isPoll
    ? payload.pollCreateData.options.map(({ label }) => label.trim()).filter(Boolean)
    : []

  const remove = async () => {
    const element = card.current
    if (element && !isCalm()) {
      const { height, marginBottom } = getComputedStyle(element)
      await element.animate(
        [
          { height, marginBottom, opacity: 1, transform: 'none' },
          { height, marginBottom, opacity: 0, transform: 'scale(0.94)', offset: 0.45 },
          { height: '0px', marginBottom: '0px', opacity: 0, transform: 'scale(0.94)' }
        ],
        { duration: 380, easing: 'cubic-bezier(0.3, 0, 0.2, 1)', fill: 'forwards' }
      ).finished
    }
    scheduledPostsService.removeScheduledPost(post.id)
    toast(t('Scheduled note deleted', { defaultValue: 'Scheduled note deleted' }), {
      duration: 8000,
      action: {
        label: t('Undo', { defaultValue: 'Undo' }),
        onClick: () => scheduledPostsService.restoreScheduledPost(post)
      }
    })
  }

  return (
    <article
      ref={card}
      className="l-note"
      data-next={place === 0}
      style={{ '--done': done, '--step': Math.min(place, 5) } as CSSProperties}
    >
      <span className="l-halo" data-now={wait <= 0} aria-hidden>
        <svg viewBox="0 0 84 84">
          <circle cx={42} cy={42} r={35} />
          <circle cx={42} cy={42} r={35} pathLength={1} />
        </svg>
        <b>
          {wait > 0 ? (
            new Intl.NumberFormat(i18n.language, {
              style: 'unit',
              unit,
              unitDisplay: 'narrow'
            }).format(count)
          ) : (
            <IconPaperPlaneTopRight />
          )}
        </b>
      </span>
      <div className="l-body">
        <PostSchedulePopover
          scheduledFor={scheduledFor}
          onScheduledForChange={(when) => {
            if (when && when > dayjs().unix()) {
              scheduledPostsService.updateScheduledPost(post.id, { scheduledFor: when })
            }
          }}
        >
          <button
            type="button"
            className="l-time"
            title={t('Change the time', { defaultValue: 'Change the time' })}
          >
            <time dateTime={new Date(scheduledFor * 1000).toISOString()}>
              {new Intl.DateTimeFormat(i18n.language, { timeStyle: 'short' }).format(
                scheduledFor * 1000
              )}
            </time>
          </button>
        </PostSchedulePopover>
        {payload.parentEvent && (
          <p className="l-kind">
            <IconBubble3 />
            <span>
              {t('Reply to', { defaultValue: 'Reply to' })}{' '}
              <SimpleUsername userId={payload.parentEvent.pubkey} className="inline" />
            </span>
          </p>
        )}
        {event && <Content event={event} clip mustLoadMedia compactMedia />}
        {options.length > 0 && (
          <ul className="l-poll">
            {options.map((option, index) => (
              <li key={index}>
                <IconChart3 />
                {option}
              </li>
            ))}
          </ul>
        )}
        <ImagePreview images={payload.images} />
        {post.lastError && (
          <p className="l-error" role="alert">
            {t('It could not be sent. Halo tries again by itself.', {
              defaultValue: 'It could not be sent. Halo tries again by itself.'
            })}{' '}
            {post.lastError}
          </p>
        )}
        <div className="l-acts">
          <button type="button" onClick={onEdit}>
            <IconFeather />
            {t('Edit')}
          </button>
          <button
            type="button"
            onClick={() =>
              scheduledPostsService.updateScheduledPost(post.id, { scheduledFor: dayjs().unix() })
            }
          >
            <IconPaperPlaneTopRight />
            {t('Send now', { defaultValue: 'Send now' })}
          </button>
          <button type="button" data-danger onClick={() => void remove()}>
            <IconTrashCan />
            {t('Delete')}
          </button>
        </div>
      </div>
    </article>
  )
}
