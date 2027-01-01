import { IconBell as BellFilled } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconBell'
import { IconBookmark as BookmarkFilled } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconBookmark'
import { IconBulletList as ListsFilled } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconBulletList'
import { IconFire3 as FireFilled } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconFire3'
import { IconGroup1 as GroupFilled } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconGroup1'
import { IconHome as HomeFilled } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconHome'
import { IconMagnifyingGlass as SearchFilled } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconMagnifyingGlass'
import { IconBell } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBell'
import { IconBookmark } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBookmark'
import { IconBulletList } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBulletList'
import { IconClock } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconClock'
import { IconFeather } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconFeather'
import { IconFire3 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconFire3'
import { IconGroup1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconGroup1'
import { IconHome } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconHome'
import { IconMagnifyingGlass } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconMagnifyingGlass'
import { IconPeopleCircle } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPeopleCircle'

/** Each place has an outlined icon, and a solid one for when you are there. */
const icons = {
  home: [IconHome, HomeFilled],
  following: [IconGroup1, GroupFilled],
  trending: [IconFire3, FireFilled],
  bookmarks: [IconBookmark, BookmarkFilled],
  lists: [IconBulletList, ListsFilled],
  search: [IconMagnifyingGlass, SearchFilled],
  notifications: [IconBell, BellFilled],
  scheduled: [IconClock, IconClock],
  write: [IconFeather, IconFeather],
  account: [IconPeopleCircle, IconPeopleCircle]
} as const

type TNavIcon = { icon: keyof typeof icons; active?: boolean }

export function NavGlyph({ icon, active = false }: TNavIcon) {
  const Glyph = icons[icon][active ? 1 : 0]
  return <Glyph size={23} aria-hidden />
}

/** A place in the bar. Its name shows on hover and is always there for screen readers. */
export default function NavIcon({
  icon,
  label,
  active,
  count,
  onClick
}: TNavIcon & { label: string; count?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="q-i"
      data-tip={label}
      data-place={icon}
      aria-label={count ? `${label} (${count})` : label}
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
    >
      <NavGlyph icon={icon} active={active} />
      {!!count && <b>{count}</b>}
    </button>
  )
}
