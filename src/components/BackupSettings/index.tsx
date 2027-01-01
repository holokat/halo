import { IconArrowsRepeat } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowsRepeat'
import { IconClock } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconClock'
import { IconCloudDownload } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCloudDownload'
import { IconCloudUpload } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCloudUpload'
import { IconFolder1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconFolder1'
import { IconFolderDownload } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconFolderDownload'
import { IconFolderUpload } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconFolderUpload'
import { IconLock } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconLock'
import { IconTrashCan } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconTrashCan'
import { SettingAction, SettingRow, SettingsSection, SettingSwitch } from '@/components/Settings'
import { useNostr } from '@/providers/NostrProvider'
import backupService from '@/services/backup.service'
import nip78SyncService from '@/services/nip78-sync.service'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '../ui/alert-dialog'

export default function BackupSettings() {
  const { t } = useTranslation()
  const nostr = useNostr()
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(false)
  const [syncStatus, setSyncStatus] = useState(nip78SyncService.getStatus())
  const [backupInfo, setBackupInfo] = useState<{
    exists: boolean
    timestamp: number | null
    date: string | null
  } | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  useEffect(() => {
    // Subscribe to sync status updates
    const unsubscribe = nip78SyncService.subscribe(setSyncStatus)
    setAutoSyncEnabled(nip78SyncService.isAutoSyncEnabled())
    return unsubscribe
  }, [])

  useEffect(() => {
    // Fetch backup info when logged in
    if (nostr.pubkey) {
      fetchBackupInfo()
    }
  }, [nostr.pubkey])

  const fetchBackupInfo = async () => {
    if (!nostr.pubkey) return
    try {
      const info = await nip78SyncService.getBackupInfo(nostr)
      setBackupInfo(info)
    } catch (error) {
      console.error('Failed to fetch backup info:', error)
    }
  }

  const handleExportToFile = async () => {
    setIsLoading(true)
    try {
      await backupService.exportToFile({
        includePrivateKeys: false,
        includeCache: false,
        includeHistory: false
      })
      toast.success(t('Backup exported successfully'))
    } catch (error) {
      console.error('Export failed:', error)
      toast.error(t('Failed to export backup'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleImportFromFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setIsLoading(true)
    try {
      await backupService.importFromFile(file, {
        includePrivateKeys: false,
        includeCache: false
      })
      toast.success(t('Backup imported successfully. Reloading...'))
      setTimeout(() => window.location.reload(), 1000)
    } catch (error) {
      console.error('Import failed:', error)
      toast.error(t('Failed to import backup'))
    } finally {
      setIsLoading(false)
      // Reset file input
      event.target.value = ''
    }
  }

  const handleBackupToNostr = async () => {
    if (!nostr.pubkey) {
      toast.error(t('Please log in to backup to Nostr'))
      return
    }

    setIsLoading(true)
    try {
      await nip78SyncService.backupToNostr(nostr, {
        includePrivateKeys: false,
        includeCache: false
      })
      toast.success(t('Backup saved to Nostr'))
      await fetchBackupInfo()
    } catch (error) {
      console.error('Backup to Nostr failed:', error)
      toast.error(t('Failed to backup to Nostr'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleRestoreFromNostr = async () => {
    if (!nostr.pubkey) {
      toast.error(t('Please log in to restore from Nostr'))
      return
    }

    setIsLoading(true)
    try {
      const backup = await nip78SyncService.restoreFromNostr(nostr, {
        includePrivateKeys: false,
        includeCache: false
      })

      if (!backup) {
        toast.error(t('No backup found on Nostr'))
        return
      }

      toast.success(t('Backup restored successfully. Reloading...'))
      setTimeout(() => window.location.reload(), 1000)
    } catch (error) {
      console.error('Restore from Nostr failed:', error)
      toast.error(t('Failed to restore from Nostr'))
    } finally {
      setIsLoading(false)
      setShowRestoreConfirm(false)
    }
  }

  const handleSync = async () => {
    if (!nostr.pubkey) {
      toast.error(t('Please log in to sync'))
      return
    }

    setIsLoading(true)
    try {
      const result = await nip78SyncService.sync(nostr, {
        includePrivateKeys: false,
        includeCache: false
      })

      if (result === 'backup') {
        toast.success(t('Settings backed up to Nostr'))
      } else if (result === 'restore') {
        toast.success(t('Settings restored from Nostr. Reloading...'))
        setTimeout(() => window.location.reload(), 1000)
      } else {
        toast.info(t('Settings are already in sync'))
      }

      await fetchBackupInfo()
    } catch (error) {
      console.error('Sync failed:', error)
      toast.error(t('Failed to sync'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleToggleAutoSync = async (enabled: boolean) => {
    if (!nostr.pubkey) {
      toast.error(t('Please log in to enable auto-sync'))
      return
    }

    if (enabled) {
      nip78SyncService.startAutoSync(nostr, {
        includePrivateKeys: false,
        includeCache: false
      })
      toast.success(t('Auto-sync enabled'))
    } else {
      nip78SyncService.stopAutoSync()
      toast.success(t('Auto-sync disabled'))
    }

    setAutoSyncEnabled(enabled)
  }

  const handleDeleteBackup = async () => {
    if (!nostr.pubkey) return

    setIsLoading(true)
    try {
      await nip78SyncService.deleteBackup(nostr)
      toast.success(t('Backup deleted from Nostr'))
      await fetchBackupInfo()
    } catch (error) {
      console.error('Delete backup failed:', error)
      toast.error(t('Failed to delete backup'))
    } finally {
      setIsLoading(false)
      setShowDeleteConfirm(false)
    }
  }

  const busy = isLoading || syncStatus.isSyncing

  return (
    <>
      <SettingsSection title={t('On this computer', { defaultValue: 'On this computer' })}>
        <SettingRow
          icon={IconFolder1}
          label={t('Export and import your settings as a JSON file')}
          stack
        >
          <div className="s-acts">
            <SettingAction
              kind="main"
              icon={IconFolderDownload}
              onClick={handleExportToFile}
              disabled={busy}
            >
              {t('Export to File')}
            </SettingAction>
            <label className="s-act cursor-pointer focus-within:ring-2 focus-within:ring-ring">
              <IconFolderUpload />
              <span>{t('Import from File')}</span>
              <input
                type="file"
                accept=".json"
                onChange={handleImportFromFile}
                className="sr-only"
                disabled={busy}
              />
            </label>
          </div>
        </SettingRow>
      </SettingsSection>

      <SettingsSection title={t('On your relays', { defaultValue: 'On your relays' })}>
        <SettingRow
          icon={IconLock}
          label={t('Your settings are encrypted with NIP-44 and stored on your relays.')}
          about={t('Only you can decrypt and access your backup.')}
        />
        {!nostr.pubkey ? (
          <p className="s-intro">{t('Please log in to use Nostr sync')}</p>
        ) : (
          <div>
            <SettingSwitch
              id="auto-sync"
              icon={IconArrowsRepeat}
              label={t('Auto-sync')}
              about={t('Automatically sync settings every 5 minutes')}
              checked={autoSyncEnabled}
              onChange={handleToggleAutoSync}
              disabled={busy}
            />
            <SettingRow icon={IconCloudUpload} label={t('Last backup')}>
              {backupInfo?.exists ? backupInfo.date : t('Never', { defaultValue: 'Never' })}
            </SettingRow>
            {syncStatus.lastSyncTime && (
              <SettingRow icon={IconClock} label={t('Last synced')}>
                {new Date(syncStatus.lastSyncTime).toLocaleString()}
              </SettingRow>
            )}
            {syncStatus.error && (
              <p className="text-destructive" role="alert">
                {syncStatus.error}
              </p>
            )}
            <div className="s-acts mt-3">
              <SettingAction
                kind="main"
                icon={IconArrowsRepeat}
                data-busy={syncStatus.isSyncing}
                onClick={handleSync}
                disabled={busy}
              >
                {syncStatus.isSyncing ? t('Syncing...') : t('Sync Now')}
              </SettingAction>
              <SettingAction icon={IconCloudUpload} onClick={handleBackupToNostr} disabled={busy}>
                {t('Backup to Nostr')}
              </SettingAction>
              {backupInfo?.exists && (
                <>
                  <SettingAction
                    icon={IconCloudDownload}
                    onClick={() => setShowRestoreConfirm(true)}
                    disabled={busy}
                  >
                    {t('Restore from Nostr')}
                  </SettingAction>
                  <SettingAction
                    kind="danger"
                    icon={IconTrashCan}
                    onClick={() => setShowDeleteConfirm(true)}
                    disabled={busy}
                  >
                    {t('Delete Remote Backup')}
                  </SettingAction>
                </>
              )}
            </div>
          </div>
        )}
      </SettingsSection>

      {/* Restore Confirmation Dialog */}
      <AlertDialog open={showRestoreConfirm} onOpenChange={setShowRestoreConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Restore from Nostr?')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t(
                'This will replace your current settings with the backup from Nostr. Your current settings will be lost. The page will reload after restore.'
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleRestoreFromNostr}>{t('Restore')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Delete Remote Backup?')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t(
                'This will permanently delete your backup from Nostr relays. This action cannot be undone.'
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteBackup}>{t('Delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
