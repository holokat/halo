import FollowButton from '@/components/FollowButton'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import { useFetchProfile } from '@/hooks'
import { haloColor } from '@/lib/halo-color'
import { IconCheckmark1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCheckmark1'
import { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

/** Somebody in a list of people: their photo in their halo, and when they were last around. */
export default function PersonRow({
  pubkey,
  lastSeen,
  picked,
  onPick
}: {
  pubkey: string
  lastSeen?: number | null
  /** In your own list people can be picked. In somebody else's you can follow them. */
  picked?: boolean
  onPick?: () => void
}) {
  const { t, i18n } = useTranslation()
  const { profile } = useFetchProfile(pubkey)
  const about = profile?.about?.replace(/\s+/g, ' ').trim()
  const name = profile?.username ?? ''

  return (
    <li
      className="f-row"
      data-picked={picked}
      style={{ '--them': haloColor(pubkey) } as CSSProperties}
      onClick={(e) => {
        if (!onPick || (e.target as HTMLElement).closest('a, button')) return
        onPick()
      }}
    >
      <UserAvatar userId={pubkey} className="f-face" />
      <div className="f-who">
        <Username userId={pubkey} className="f-name" skeletonClassName="h-5" />
        {about && <p>{about}</p>}
      </div>
      {lastSeen && (
        <time dateTime={new Date(lastSeen).toISOString()}>{ago(lastSeen, i18n.language)}</time>
      )}
      {onPick ? (
        <button
          type="button"
          role="checkbox"
          className="f-check"
          aria-checked={!!picked}
          aria-label={t('Pick {{name}}', { name, defaultValue: 'Pick {{name}}' })}
          onClick={onPick}
        >
          <IconCheckmark1 />
        </button>
      ) : (
        <FollowButton pubkey={pubkey} />
      )}
    </li>
  )
}

const DAY = 24 * 60 * 60 * 1000

function ago(at: number, language: string) {
  const days = Math.floor((Date.now() - at) / DAY)
  const format = new Intl.RelativeTimeFormat(language.replace('_', '-'), { numeric: 'auto' })
  if (days < 30) return format.format(-days, 'day')
  if (days < 365) return format.format(-Math.floor(days / 30), 'month')
  return format.format(-Math.floor(days / 365), 'year')
}
