import SettingsListItem from '@/components/SettingsListItem'
import AccountManager from '@/components/AccountManager'
import LoginDialog from '@/components/LoginDialog'
import LogoutDialog from '@/components/LogoutDialog'
import PubkeyCopy from '@/components/PubkeyCopy'
import NpubQrCode from '@/components/NpubQrCode'
import { SimpleUserAvatar } from '@/components/UserAvatar'
import { SimpleUsername } from '@/components/Username'
import PrimaryPageLayout from '@/layouts/PrimaryPageLayout'
import { toProfile, toSettings } from '@/lib/link'
import { buildInviteUrl } from '@/lib/invite'
import { usePrimaryPage, useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'

import { toast } from 'sonner'
import { forwardRef, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

const MePage = forwardRef((_, ref) => {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { navigate } = usePrimaryPage()
  const { pubkey } = useNostr()
  const [loginDialogOpen, setLoginDialogOpen] = useState(false)
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)
  const [inviteCopied, setInviteCopied] = useState(false)
  const [qrDialogOpen, setQrDialogOpen] = useState(false)

  const inviteLink = useMemo(() => {
    if (!pubkey) return ''
    return buildInviteUrl(pubkey, window.location.origin) ?? ''
  }, [pubkey])

  const handleCopyInvite = async () => {
    if (!inviteLink) return

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(inviteLink)
        setInviteCopied(true)
        toast.success(
          t('Invite link copied to clipboard!', {
            defaultValue: 'Invite link copied to clipboard!'
          })
        )
        setTimeout(() => setInviteCopied(false), 2000)
      } else {
        const textArea = document.createElement('textarea')
        textArea.value = inviteLink
        textArea.style.position = 'fixed'
        textArea.style.left = '-999999px'
        textArea.style.top = '-999999px'
        document.body.appendChild(textArea)
        textArea.focus()
        textArea.select()

        const successful = document.execCommand('copy')
        document.body.removeChild(textArea)

        if (successful) {
          setInviteCopied(true)
          toast.success(
            t('Invite link copied to clipboard!', {
              defaultValue: 'Invite link copied to clipboard!'
            })
          )
          setTimeout(() => setInviteCopied(false), 2000)
        } else {
          throw new Error('Copy command was unsuccessful')
        }
      }
    } catch (error) {
      console.error('Failed to copy:', error)
      toast.error(
        t('Failed to copy invite link', {
          defaultValue: 'Failed to copy invite link'
        })
      )
    }
  }

  if (!pubkey) {
    return (
      <PrimaryPageLayout ref={ref} pageName="me">
        <div className="q-col pt-8">
          <AccountManager />
        </div>
      </PrimaryPageLayout>
    )
  }

  return (
    <PrimaryPageLayout ref={ref} pageName="me">
      <div className="q-person">
        <SimpleUserAvatar userId={pubkey} className="q-portrait" />
        <h1>
          <SimpleUsername userId={pubkey} skeletonClassName="h-12 w-64" />
        </h1>
        <div className="q-row">
          <button type="button" className="q-act" onClick={handleCopyInvite} disabled={!inviteLink}>
            {inviteCopied
              ? t('Copied!')
              : t('Copy invite link', { defaultValue: 'Copy invite link' })}
          </button>
          <PubkeyCopy pubkey={pubkey} />
          <button type="button" className="q-w" onClick={() => setQrDialogOpen(true)}>
            {t('QR code', { defaultValue: 'QR code' })}
          </button>
        </div>
      </div>

      <div className="q-col">
        <SettingsListItem
          label={t('Your profile', { defaultValue: 'Your profile' })}
          onClick={() => push(toProfile(pubkey))}
        />
        <SettingsListItem label={t('Lists')} onClick={() => navigate('lists')} />
        <SettingsListItem label={t('Settings')} onClick={() => push(toSettings())} />
        <SettingsListItem label={t('Switch account')} onClick={() => setLoginDialogOpen(true)} />
        <SettingsListItem label={t('Logout')} onClick={() => setLogoutDialogOpen(true)} />
      </div>
      <LoginDialog open={loginDialogOpen} setOpen={setLoginDialogOpen} />
      <LogoutDialog open={logoutDialogOpen} setOpen={setLogoutDialogOpen} />
      <NpubQrCode pubkey={pubkey} variant="dialog" open={qrDialogOpen} setOpen={setQrDialogOpen} />
    </PrimaryPageLayout>
  )
})
MePage.displayName = 'MePage'
export default MePage
