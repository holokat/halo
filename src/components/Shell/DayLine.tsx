import { useLitTime } from '@/lib/reading-light'
import { useTranslation } from 'react-i18next'

/** Says when the note you are reading was written: "Friday evening". */
export default function DayLine() {
  const { t, i18n } = useTranslation()
  const at = useLitTime()
  if (!at) return <div className="q-day" />

  const date = new Date(at * 1000)
  const hour = date.getHours()
  const part =
    hour < 5
      ? t('night', { defaultValue: 'night' })
      : hour < 12
        ? t('morning', { defaultValue: 'morning' })
        : hour < 18
          ? t('afternoon', { defaultValue: 'afternoon' })
          : hour < 22
            ? t('evening', { defaultValue: 'evening' })
            : t('night', { defaultValue: 'night' })
  const recent = Date.now() - date.getTime() < 6 * 86_400_000
  const day = recent
    ? date.toLocaleDateString(i18n.language, { weekday: 'long' })
    : date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'long' })

  return (
    <div className="q-day" aria-hidden="true">
      {day} {part}
    </div>
  )
}
