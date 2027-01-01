import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger
} from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useScheduledPosts } from '@/hooks/useScheduledPosts'
import '@/styles/write.css'
import { toScheduled } from '@/lib/link'
import { useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { IconCalendar1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCalendar1'
import { IconClock } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconClock'
import { IconHourglass } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconHourglass'
import { IconSunrise } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconSunrise'
import { IconSunset } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconSunset'
import dayjs, { Dayjs } from 'dayjs'
import { ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'

const EVENING = 19
const MORNING = 9

const at = (day: Dayjs, hour: number) => day.hour(hour).startOf('hour')

function readWhen(date: string, time: string) {
  if (!date) return null
  const when = dayjs(`${date}T${time || '09:00'}`)
  return when.isValid() ? when.startOf('minute').unix() : null
}

/** When to send a note, chosen from the note window. */
export default function PostSchedulePopover({
  scheduledFor,
  onScheduledForChange,
  onLeave,
  disabled,
  children
}: {
  scheduledFor: number | null
  onScheduledForChange: (timestamp: number | null) => void
  /** Called before opening the list of waiting notes, to put this one away. */
  onLeave?: () => void
  disabled?: boolean
  /** What to press, when it isn't the clock of the note window. */
  children?: ReactNode
}) {
  const { t, i18n } = useTranslation()
  const { push } = useSecondaryPage()
  const { account } = useNostr()
  const { isSmallScreen } = useScreenSize()
  const posts = useScheduledPosts()
  const [open, setOpen] = useState(false)
  const label = t('Send it later', { defaultValue: 'Send it later' })

  const button = children ?? (
    <button
      type="button"
      className="q-tool"
      title={label}
      aria-label={label}
      data-on={!!scheduledFor}
      disabled={disabled}
    >
      <IconClock />
    </button>
  )

  const content = () => {
    const now = dayjs()
    const tomorrow = now.add(1, 'day')
    const monday = now.add((8 - now.day()) % 7 || 7, 'day')
    const choices = [
      {
        icon: IconHourglass,
        label: t('In an hour', { defaultValue: 'In an hour' }),
        when: now.add(1, 'hour').startOf('minute')
      },
      now.hour() < EVENING - 1 && {
        icon: IconSunset,
        label: t('This evening', { defaultValue: 'This evening' }),
        when: at(now, EVENING)
      },
      {
        icon: IconSunrise,
        label: t('Tomorrow morning', { defaultValue: 'Tomorrow morning' }),
        when: at(tomorrow, MORNING)
      },
      !monday.isSame(tomorrow, 'day') && {
        icon: IconCalendar1,
        label: t('Monday morning', { defaultValue: 'Monday morning' }),
        when: at(monday, MORNING)
      }
    ].filter((choice) => !!choice)
    const chosen = scheduledFor ? dayjs.unix(scheduledFor) : null
    const waiting = onLeave ? posts.length : 0

    return (
      <div className="w-later">
        <p>
          {t(
            'Halo has to be open to send it. If it is closed, the note goes out when you come back.',
            {
              defaultValue:
                'Halo has to be open to send it. If it is closed, the note goes out when you come back.'
            }
          )}{' '}
          {account?.signerType === 'nip-07' &&
            t('Your signer may still ask you to approve when it is time to send.')}
        </p>
        <div className="w-later-choices">
          {choices.map(({ icon: Icon, label, when }) => (
            <button
              key={label}
              type="button"
              data-on={scheduledFor === when.unix()}
              onClick={() => {
                onScheduledForChange(when.unix())
                setOpen(false)
              }}
            >
              <Icon />
              <span>{label}</span>
              <span>
                {new Intl.DateTimeFormat(i18n.language, {
                  weekday: when.isSame(now, 'day') ? undefined : 'short',
                  hour: 'numeric',
                  minute: '2-digit'
                }).format(when.toDate())}
              </span>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Input
            type="date"
            min={now.format('YYYY-MM-DD')}
            value={chosen?.format('YYYY-MM-DD') ?? ''}
            onChange={(e) =>
              onScheduledForChange(readWhen(e.target.value, chosen?.format('HH:mm') ?? ''))
            }
            aria-label={t('Schedule date')}
          />
          <Input
            type="time"
            value={chosen?.format('HH:mm') ?? ''}
            onChange={(e) =>
              onScheduledForChange(readWhen((chosen ?? now).format('YYYY-MM-DD'), e.target.value))
            }
            aria-label={t('Schedule time')}
          />
        </div>
        {(scheduledFor || waiting > 0) && (
          <div className="flex items-center justify-between gap-4">
            {onLeave && waiting > 0 && (
              <button
                type="button"
                className="q-w"
                onClick={() => {
                  setOpen(false)
                  onLeave()
                  push(toScheduled())
                }}
              >
                {t('{{count}} waiting to go out', {
                  count: waiting,
                  defaultValue: '{{count}} waiting to go out'
                })}
              </button>
            )}
            {scheduledFor && (
              <button type="button" className="q-act ms-auto" onClick={() => setOpen(false)}>
                {t('Done', { defaultValue: 'Done' })}
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  if (isSmallScreen) {
    return (
      <Drawer open={open} onOpenChange={setOpen} shouldScaleBackground={false}>
        <DrawerTrigger asChild>{button}</DrawerTrigger>
        <DrawerContent className="max-h-[85dvh]">
          <DrawerTitle className="q-title-sm px-6">{label}</DrawerTitle>
          <DrawerDescription className="sr-only">
            {t('Pick a date and time to schedule your post')}
          </DrawerDescription>
          <div className="px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-2">
            {open && content()}
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent
        align="start"
        side={children ? 'bottom' : 'top'}
        sideOffset={10}
        className="w-pop w-[360px] p-6"
      >
        <div className="q-title-sm mb-1">{label}</div>
        {content()}
      </PopoverContent>
    </Popover>
  )
}
