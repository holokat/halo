import { IconCheckmark1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCheckmark1'
import { IconCloud } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCloud'
import { IconFingerPrint1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconFingerPrint1'
import { IconKey1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconKey1'
import { IconLock } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconLock'
import { IconSquareBehindSquare1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconSquareBehindSquare1'
import {
  SettingAction,
  settingChanged,
  SettingRow,
  SettingsEmpty,
  SettingsLayout,
  SettingsSection
} from '@/components/Settings'
import { SimpleUserAvatar } from '@/components/UserAvatar'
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
  const hasKey = !!(nsec || ncryptsec)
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

  const copyButton = (
    value: string,
    field: Exclude<TCopiedField, null>,
    label: string,
    kind?: 'danger'
  ) => (
    <SettingAction
      icon={copiedField === field ? IconCheckmark1 : IconSquareBehindSquare1}
      kind={kind}
      onClick={() => {
        void copyText(value, field)
        if (!kind) settingChanged()
      }}
    >
      {copiedField === field ? t('Copied!') : label}
    </SettingAction>
  )

  return (
    <SettingsLayout ref={ref} index={index} page="keys" title={t('Keys')}>
      {!pubkey ? (
        <SettingsSection>
          <SettingsEmpty icon={IconKey1}>
            {t('Sign in to view key details for your account.')}
          </SettingsEmpty>
        </SettingsSection>
      ) : (
        <>
          <section className="s-section s-id">
            <SimpleUserAvatar userId={pubkey} size="large" />
            <div className="min-w-0 flex-1">
              <h2>{t('Account ID', { defaultValue: 'Account ID' })}</h2>
              <p>
                {t('AccountIdExplained', {
                  defaultValue:
                    'This is how people find you, in Halo and every other Nostr app. Safe to share.'
                })}
              </p>
              <code>{npub}</code>
              {npub &&
                copyButton(
                  npub,
                  'public',
                  t('Copy Account ID', { defaultValue: 'Copy Account ID' })
                )}
            </div>
          </section>
          <SettingsSection title={t('Private Key')} className={hasKey ? 's-secret' : undefined}>
            <SettingRow
              icon={hasKey ? IconKey1 : IconLock}
              label={
                hasKey
                  ? t('Never share your private key. Anyone with it can control your account.')
                  : t(getUnavailablePrivateKeyReason(account?.signerType))
              }
              stack
            >
              {hasKey && (
                <div className="s-acts">
                  {nsec && copyButton(nsec, 'nsec', t('Copy private key (nsec)'), 'danger')}
                  {ncryptsec &&
                    copyButton(
                      ncryptsec,
                      'ncryptsec',
                      t('Copy encrypted private key (ncryptsec)'),
                      'danger'
                    )}
                </div>
              )}
            </SettingRow>
          </SettingsSection>
          <SettingsSection>
            <SettingRow icon={IconFingerPrint1} label={t('Sign-in method')}>
              {t(getSignerTypeLabel(account?.signerType))}
            </SettingRow>
            <SettingRow
              icon={IconCloud}
              label={t('Recovery')}
              about={t('Keep a backup so you can recover your account if you lose access.')}
            >
              <SettingAction onClick={() => push(toBackupSettings())}>
                {t('Open Backup & Sync')}
              </SettingAction>
            </SettingRow>
          </SettingsSection>
        </>
      )}
    </SettingsLayout>
  )
})

KeysSettingsPage.displayName = 'KeysSettingsPage'
export default KeysSettingsPage
