import HideUntrustedContentButton from '@/components/HideUntrustedContentButton'
import NotificationList from '@/components/NotificationList'
import PrimaryPageLayout from '@/layouts/PrimaryPageLayout'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'

const NotificationListPage = forwardRef((_, ref) => {
  const { t } = useTranslation()

  return (
    <PrimaryPageLayout
      ref={ref}
      pageName="notifications"
      title={t('Notifications')}
      left={null}
      controls={<HideUntrustedContentButton type="notifications" />}
    >
      <NotificationList />
    </PrimaryPageLayout>
  )
})
NotificationListPage.displayName = 'NotificationListPage'
export default NotificationListPage
