import ScheduledNotes from '@/components/ScheduledNotes'
import { SettingsLayout } from '@/components/Settings'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'

const ScheduledPostsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()

  return (
    <SettingsLayout
      ref={ref}
      index={index}
      page="scheduled"
      title={t('Scheduled posts', { defaultValue: 'Scheduled posts' })}
    >
      <ScheduledNotes />
    </SettingsLayout>
  )
})
ScheduledPostsPage.displayName = 'ScheduledPostsPage'
export default ScheduledPostsPage
