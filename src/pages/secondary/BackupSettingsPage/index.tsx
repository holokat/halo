import BackupSettings from '@/components/BackupSettings'
import { SettingsLayout } from '@/components/Settings'
import { forwardRef } from 'react'
import { useTranslation } from 'react-i18next'

const BackupSettingsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()

  return (
    <SettingsLayout ref={ref} index={index} page="backup" title={t('Backup & Sync')}>
      <BackupSettings />
    </SettingsLayout>
  )
})

BackupSettingsPage.displayName = 'BackupSettingsPage'
export default BackupSettingsPage
