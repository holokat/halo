import SettingsListItem from '@/components/SettingsListItem'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { isDevEnv } from '@/lib/utils'
import { useNostr } from '@/providers/NostrProvider'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import AccountList from '../AccountList'
import GenerateNewAccount from './GenerateNewAccount'
import NostrConnectLogin from './NostrConnectionLogin'
import NpubLogin from './NpubLogin'
import SignupOnboarding from './SignupOnboarding'

type TAccountManagerPage = 'signer' | 'generate' | 'npub' | 'signup' | null

export default function AccountManager({ close }: { close?: () => void }) {
  const [page, setPage] = useState<TAccountManagerPage>(null)

  return (
    <>
      {page === 'signer' ? (
        <NostrConnectLogin back={() => setPage(null)} onLoginSuccess={() => close?.()} />
      ) : page === 'generate' ? (
        <GenerateNewAccount back={() => setPage(null)} onLoginSuccess={() => close?.()} />
      ) : page === 'npub' ? (
        <NpubLogin back={() => setPage(null)} onLoginSuccess={() => close?.()} />
      ) : page === 'signup' ? (
        <SignupOnboarding back={() => setPage(null)} onComplete={() => close?.()} />
      ) : (
        <AccountManagerNav setPage={setPage} close={close} />
      )}
    </>
  )
}

function AccountManagerNav({
  setPage,
  close
}: {
  setPage: (page: TAccountManagerPage) => void
  close?: () => void
}) {
  const { t } = useTranslation()
  const { nip07Login, accounts } = useNostr()
  const [showNoExtensionDialog, setShowNoExtensionDialog] = useState(false)

  const handleExtensionLogin = () => {
    if (!window.nostr) {
      setShowNoExtensionDialog(true)
      return
    }

    nip07Login()
      .then(() => close?.())
      .catch(() => {})
  }

  return (
    <div onClick={(e) => e.stopPropagation()}>
      <h2 className="q-title-sm">{t('Log in', { defaultValue: 'Log in' })}</h2>
      <div className="mt-3">
        <SettingsListItem
          label={t('Browser extension', { defaultValue: 'Browser extension' })}
          description={t('Your key stays in an extension such as nos2x', {
            defaultValue: 'Your key stays in an extension such as nos2x'
          })}
          onClick={handleExtensionLogin}
        />
        <SettingsListItem
          label={t('Signer app', { defaultValue: 'Signer app' })}
          description={t('Your key stays in an app such as Amber or Aegis', {
            defaultValue: 'Your key stays in an app such as Amber or Aegis'
          })}
          onClick={() => setPage('signer')}
        />
        {isDevEnv() && (
          <SettingsListItem label="Public key, read only" onClick={() => setPage('npub')} />
        )}
      </div>

      <div className="q-set">
        <h2>{t("Don't have an account yet?")}</h2>
        <div className="q-row">
          <button type="button" className="q-act" onClick={() => setPage('signup')}>
            {t('Sign up')}
          </button>
          <button type="button" className="q-w" onClick={() => setPage('generate')}>
            {t('Just make me a key', { defaultValue: 'Just make me a key' })}
          </button>
        </div>
      </div>

      {accounts.length > 0 && (
        <div className="q-set pb-0">
          <h2>{t('Logged in Accounts')}</h2>
          <AccountList afterSwitch={() => close?.()} />
        </div>
      )}
      <Dialog open={showNoExtensionDialog} onOpenChange={setShowNoExtensionDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>No extension found</DialogTitle>
            <DialogDescription>
              Install a browser signer extension, then come back and choose Browser extension again.
            </DialogDescription>
          </DialogHeader>
          <div className="q-row mt-0">
            <a
              href="https://chromewebstore.google.com/detail/nos2x/kpgefcfmnafjgpblomihpgmejjdanjjp"
              target="_blank"
              rel="noreferrer"
              className="q-word"
            >
              nos2x
            </a>
            <a href="https://keys.band" target="_blank" rel="noreferrer" className="q-word">
              keys.band
            </a>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
