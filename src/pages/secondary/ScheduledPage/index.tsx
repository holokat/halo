import ScheduledNotes from '@/components/ScheduledNotes'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'

const ScheduledPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()

  return (
    <SecondaryPageLayout
      ref={ref}
      index={index}
      title={t('Scheduled', { defaultValue: 'Scheduled' })}
    >
      <div className="q-col">
        <ScheduledNotes />
      </div>
    </SecondaryPageLayout>
  )
})
ScheduledPage.displayName = 'ScheduledPage'
export default ScheduledPage
