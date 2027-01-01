import SettingsListItem from '@/components/SettingsListItem'
import AccountCode from '@/components/AccountCode'
import AccountManager from '@/components/AccountManager'
import InviteShare from '@/components/InviteShare'
import LoginDialog from '@/components/LoginDialog'
import LogoutDialog from '@/components/LogoutDialog'
import PersonHalo from '@/components/PersonHalo'
import PubkeyCopy from '@/components/PubkeyCopy'
import { SimpleUserAvatar } from '@/components/UserAvatar'
import { SimpleUsername } from '@/components/Username'
import PrimaryPageLayout from '@/layouts/PrimaryPageLayout'
import { toProfile, toSettings } from '@/lib/link'
import { usePrimaryPage, useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { forwardRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

const MePage = forwardRef((_, ref) => {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { navigate } = usePrimaryPage()
  const { pubkey } = useNostr()
  const [loginDialogOpen, setLoginDialogOpen] = useState(false)
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [qrDialogOpen, setQrDialogOpen] = useState(false)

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
        <PersonHalo pubkey={pubkey}>
          <SimpleUserAvatar userId={pubkey} />
        </PersonHalo>
        <h1>
          <SimpleUsername userId={pubkey} skeletonClassName="h-12 w-64" />
        </h1>
        <div className="q-row">
          <button type="button" className="q-act" onClick={() => setInviteOpen(true)}>
            {t('Invite someone', { defaultValue: 'Invite someone' })}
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
      <AccountCode pubkey={pubkey} open={qrDialogOpen} setOpen={setQrDialogOpen} />
      <InviteShare pubkey={pubkey} open={inviteOpen} setOpen={setInviteOpen} />
    </PrimaryPageLayout>
  )
})
MePage.displayName = 'MePage'
export default MePage
