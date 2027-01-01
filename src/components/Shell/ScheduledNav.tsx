import { useScheduledPosts } from '@/hooks/useScheduledPosts'
import { toScheduled } from '@/lib/link'
import { useSecondaryPage } from '@/PageManager'
import { useTranslation } from 'react-i18next'
import NavIcon from './NavIcon'

/** The clock beside the feather. It is only there while a note is waiting. */
export default function ScheduledNav() {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const count = useScheduledPosts().length
  if (!count) return null

  return (
    <NavIcon
      icon="scheduled"
      label={t('Scheduled', { defaultValue: 'Scheduled' })}
      count={String(count)}
      onClick={() => push(toScheduled())}
    />
  )
}
