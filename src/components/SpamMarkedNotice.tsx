import { cn } from '@/lib/utils'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useTranslation } from 'react-i18next'

export default function SpamMarkedNotice({
  pubkey,
  className
}: {
  pubkey: string
  className?: string
}) {
  const { t } = useTranslation()
  const { markNotSpam } = useSpamFilter()

  return (
    <p className={cn('q-end', className)} role="status">
      {t('You marked this person as spam.', { defaultValue: 'You marked this person as spam.' })}{' '}
      <button type="button" className="q-word" onClick={() => markNotSpam(pubkey)}>
        {t('Not spam', { defaultValue: 'Not spam' })}
      </button>
    </p>
  )
}
