import { isSameAccount } from '@/lib/account'
import { formatPubkey } from '@/lib/pubkey'
import { useLeaveAccountWarning } from '@/hooks/useLeaveAccountWarning'
import { useNostr } from '@/providers/NostrProvider'
import { TAccountPointer, TSignerType } from '@/types'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SimpleUserAvatar } from '../UserAvatar'
import { SimpleUsername } from '../Username'

export default function AccountList({
  className,
  afterSwitch
}: {
  className?: string
  afterSwitch: () => void
}) {
  const { t } = useTranslation()
  const { accounts, account, switchAccount, removeAccount } = useNostr()
  const leaveWarning = useLeaveAccountWarning()
  const [switchingAccount, setSwitchingAccount] = useState<TAccountPointer | null>(null)

  return (
    <div className={className}>
      {accounts.map((act) => {
        const isCurrent = isSameAccount(act, account)
        return (
          <div key={`${act.pubkey}-${act.signerType}`} className="q-line">
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-4 py-2 text-start"
              aria-current={isCurrent ? 'true' : undefined}
              disabled={!!switchingAccount}
              onClick={() => {
                if (isCurrent) return
                setSwitchingAccount(act)
                switchAccount(act)
                  .then(() => afterSwitch())
                  .finally(() => setSwitchingAccount(null))
              }}
            >
              <SimpleUserAvatar userId={act.pubkey} className="size-10" />
              <span className="min-w-0">
                <SimpleUsername userId={act.pubkey} className="truncate font-medium" />
                <span className="block truncate text-muted-foreground">
                  {isSameAccount(act, switchingAccount)
                    ? t('Switching', { defaultValue: 'Switching' })
                    : isCurrent
                      ? t('Reading as this account', { defaultValue: 'Reading as this account' })
                      : `${formatPubkey(act.pubkey)}, ${SIGNERS[act.signerType] ?? act.signerType}`}
                </span>
              </span>
            </button>
            <button
              type="button"
              className="q-w"
              onClick={() => confirm(leaveWarning(act)) && removeAccount(act)}
            >
              {t('Remove')}
            </button>
          </div>
        )
      })}
    </div>
  )
}

const SIGNERS: Partial<Record<TSignerType, string>> = {
  'nip-07': 'browser extension',
  bunker: 'signer app',
  ncryptsec: 'key',
  nsec: 'key',
  npub: 'read only'
}
