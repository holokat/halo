import { SettingRow, SettingsLayout, SettingsSection } from '@/components/Settings'
import { toBackupSettings } from '@/lib/link'
import { pubkeyToNpub } from '@/lib/pubkey'
import { useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { TSignerType } from '@/types'
import { forwardRef, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

type TCopiedField = 'public' | 'nsec' | 'ncryptsec' | null

function getSignerTypeLabel(signerType?: TSignerType) {
  if (signerType === 'nip-07') return 'Extension'
  if (signerType === 'bunker') return 'Remote signer'
  if (signerType === 'ncryptsec') return 'Encrypted key (ncryptsec)'
  if (signerType === 'nsec' || signerType === 'browser-nsec') return 'Private key (nsec)'
  if (signerType === 'npub') return 'Read-only (npub)'
  return 'Unknown'
}

function getUnavailablePrivateKeyReason(signerType?: TSignerType) {
  if (signerType === 'nip-07') {
    return 'You signed in with an extension, so your private key stays in the extension.'
  }
  if (signerType === 'bunker') {
    return 'You signed in with a remote signer, so your private key is managed there.'
  }
  if (signerType === 'npub') {
    return 'This account is read-only, so there is no private key to copy.'
  }
  return 'Your private key is not available on this device.'
}

const KeysSettingsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { pubkey, account, nsec, ncryptsec } = useNostr()
  const [copiedField, setCopiedField] = useState<TCopiedField>(null)
  const npub = useMemo(() => (pubkey ? pubkeyToNpub(pubkey) : null), [pubkey])

  const copyText = async (value: string, field: Exclude<TCopiedField, null>) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedField(field)
      setTimeout(() => {
        setCopiedField((current) => (current === field ? null : current))
      }, 2000)
    } catch {
      toast.error(t('Failed to copy'))
    }
  }

  const copyButton = (value: string, field: Exclude<TCopiedField, null>, label: string) => (
    <button type="button" className="q-word" onClick={() => copyText(value, field)}>
      {copiedField === field ? t('Copied!') : label}
    </button>
  )

  return (
    <SettingsLayout ref={ref} index={index} page="keys" title={t('Keys')}>
      <p className="qr">
        {t('KeysExplained', {
          defaultValue:
            'Your Account ID is like your username. Your private key is like your password.'
        })}
      </p>
      {!pubkey ? (
        <div className="q-end">{t('Sign in to view key details for your account.')}</div>
      ) : (
        <>
          <SettingsSection title={t('Account ID', { defaultValue: 'Account ID' })}>
            <p className="text-muted-foreground">{t('Safe to share with others.')}</p>
            <p className="my-3 select-text break-all">{npub}</p>
            {npub &&
              copyButton(npub, 'public', t('Copy Account ID', { defaultValue: 'Copy Account ID' }))}
          </SettingsSection>
          <SettingsSection title={t('Private Key')}>
            <p className="text-muted-foreground">
              {nsec || ncryptsec
                ? t('Never share your private key. Anyone with it can control your account.')
                : t(getUnavailablePrivateKeyReason(account?.signerType))}
            </p>
            {(nsec || ncryptsec) && (
              <div className="q-row">
                {nsec && copyButton(nsec, 'nsec', t('Copy private key (nsec)'))}
                {ncryptsec &&
                  copyButton(ncryptsec, 'ncryptsec', t('Copy encrypted private key (ncryptsec)'))}
              </div>
            )}
          </SettingsSection>
          <SettingsSection>
            <SettingRow label={t('Sign-in method')}>
              {t(getSignerTypeLabel(account?.signerType))}
            </SettingRow>
            <SettingRow
              label={t('Recovery')}
              about={t('Keep a backup so you can recover your account if you lose access.')}
            >
              <button type="button" className="q-word" onClick={() => push(toBackupSettings())}>
                {t('Open Backup & Sync')}
              </button>
            </SettingRow>
          </SettingsSection>
        </>
      )}
    </SettingsLayout>
  )
})

KeysSettingsPage.displayName = 'KeysSettingsPage'
export default KeysSettingsPage
