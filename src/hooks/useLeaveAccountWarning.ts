import { TAccountPointer } from '@/types'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'

const KEPT_HERE = new Set(['nsec', 'browser-nsec', 'ncryptsec'])

/** What somebody should know before an account leaves this browser. */
export function useLeaveAccountWarning() {
  const { t } = useTranslation()

  return useCallback(
    (account: TAccountPointer | null) =>
      account && KEPT_HERE.has(account.signerType)
        ? t('LeaveKeyAccountWarning', {
            defaultValue:
              'This removes the account’s private key from this browser. Copy the key first, under Settings, Keys. To log in again, you will need it in a browser extension or signer app.'
          })
        : t('You will need your key or signer to log back in.'),
    [t]
  )
}
