import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger
} from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { toScheduledPostsSettings } from '@/lib/link'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { useSecondaryPage } from '@/PageManager'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { TSignerType } from '@/types'
import dayjs from 'dayjs'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

function formatDateTimeInputValue(timestamp: number | null) {
  return timestamp ? dayjs(timestamp * 1000).format('YYYY-MM-DDTHH:mm') : ''
}

function parseDateTimeInputValue(value: string) {
  if (!value) return null

  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.startOf('minute').unix() : null
}

function formatDateInputValue(timestamp: number | null) {
  return timestamp ? dayjs(timestamp * 1000).format('YYYY-MM-DD') : ''
}

function formatTimeInputValue(timestamp: number | null) {
  return timestamp ? dayjs(timestamp * 1000).format('HH:mm') : ''
}

function parseDateAndTimeInputValue(dateValue: string, timeValue: string) {
  if (!dateValue) return null

  const parsed = dayjs(`${dateValue}T${timeValue || '00:00'}`)
  return parsed.isValid() ? parsed.startOf('minute').unix() : null
}

function formatScheduledDateTime(timestamp: number) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(timestamp * 1000)
}

export default function PostSchedulePopover({
  scheduledFor,
  onScheduledForChange,
  signerType,
  onViewQueue,
  buttonClassName
}: {
  scheduledFor: number | null
  onScheduledForChange: (timestamp: number | null) => void
  signerType?: TSignerType | null
  onViewQueue?: () => void
  buttonClassName?: string
}) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { isSmallScreen } = useScreenSize()
  const [open, setOpen] = useState(false)
  const quickOptions = useMemo(() => {
    const now = dayjs()

    return [
      {
        label: t('In 30m'),
        timestamp: now.add(30, 'minute').startOf('minute').unix()
      },
      {
        label: t('In 2h'),
        timestamp: now.add(2, 'hour').startOf('minute').unix()
      },
      {
        label: t('Tomorrow 9AM'),
        timestamp: now.add(1, 'day').hour(9).minute(0).second(0).millisecond(0).unix()
      }
    ]
  }, [t])
  const minValue = dayjs().add(1, 'minute').startOf('minute').format('YYYY-MM-DDTHH:mm')
  const minDateValue = dayjs().format('YYYY-MM-DD')

  const button = (
    <button type="button" className={cn('q-w', buttonClassName)} data-on={!!scheduledFor}>
      {scheduledFor ? formatScheduledDateTime(scheduledFor) : t('Later', { defaultValue: 'Later' })}
    </button>
  )

  const handleDateChange = (dateValue: string) => {
    if (!dateValue) {
      onScheduledForChange(null)
      return
    }

    const timeValue =
      formatTimeInputValue(scheduledFor) || dayjs().add(30, 'minute').format('HH:mm')
    onScheduledForChange(parseDateAndTimeInputValue(dateValue, timeValue))
  }

  const handleTimeChange = (timeValue: string) => {
    const dateValue = formatDateInputValue(scheduledFor)
    if (!dateValue) return
    onScheduledForChange(parseDateAndTimeInputValue(dateValue, timeValue))
  }

  const viewQueue = () => {
    setOpen(false)
    window.setTimeout(() => {
      if (onViewQueue) {
        onViewQueue()
        return
      }
      push(toScheduledPostsSettings())
    }, 0)
  }

  const content = (
    <div className="grid gap-4">
      <p>
        {t(
          'Halo has to be open to send it. If it is closed, the note goes out when you come back.',
          {
            defaultValue:
              'Halo has to be open to send it. If it is closed, the note goes out when you come back.'
          }
        )}{' '}
        {signerType === 'nip-07' &&
          t('Your signer may still ask you to approve when it is time to send.')}
      </p>
      {isSmallScreen ? (
        <div className="grid grid-cols-2 gap-3">
          <Input
            type="date"
            min={minDateValue}
            value={formatDateInputValue(scheduledFor)}
            onChange={(event) => handleDateChange(event.target.value)}
            aria-label={t('Schedule date')}
          />
          <Input
            type="time"
            value={formatTimeInputValue(scheduledFor)}
            onChange={(event) => handleTimeChange(event.target.value)}
            aria-label={t('Schedule time')}
            disabled={!scheduledFor}
          />
        </div>
      ) : (
        <Input
          type="datetime-local"
          min={minValue}
          value={formatDateTimeInputValue(scheduledFor)}
          onChange={(event) => onScheduledForChange(parseDateTimeInputValue(event.target.value))}
          aria-label={t('Schedule time')}
        />
      )}
      <div className="q-row mt-0">
        {quickOptions.map((option) => (
          <button
            key={option.label}
            type="button"
            className="q-w"
            data-on={scheduledFor === option.timestamp}
            onClick={() => onScheduledForChange(option.timestamp)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="q-row mt-0">
        {scheduledFor && (
          <button type="button" className="q-act" onClick={() => setOpen(false)}>
            {t('Done', { defaultValue: 'Done' })}
          </button>
        )}
        {scheduledFor && (
          <button type="button" className="q-w" onClick={() => onScheduledForChange(null)}>
            {t('Send now instead', { defaultValue: 'Send now instead' })}
          </button>
        )}
        <button type="button" className="q-word" onClick={viewQueue}>
          {t('Scheduled notes', { defaultValue: 'Scheduled notes' })}
        </button>
      </div>
    </div>
  )

  if (isSmallScreen) {
    return (
      <Drawer open={open} onOpenChange={setOpen} shouldScaleBackground={false}>
        <DrawerTrigger asChild>{button}</DrawerTrigger>
        <DrawerContent className="max-h-[85dvh]">
          <DrawerTitle className="q-title-sm px-6">
            {t('Send it later', { defaultValue: 'Send it later' })}
          </DrawerTitle>
          <DrawerDescription className="sr-only">
            {t('Pick a date and time to schedule your post')}
          </DrawerDescription>
          <div className="px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-2">{content}</div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent align="start" side="top" className="w-96 p-6">
        <div className="q-title-sm mb-2">
          {t('Send it later', { defaultValue: 'Send it later' })}
        </div>
        {content}
      </PopoverContent>
    </Popover>
  )
}
