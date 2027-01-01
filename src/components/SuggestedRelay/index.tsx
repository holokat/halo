import RelayHealthBadge from '@/components/RelayHealthBadge'
import { toRelay } from '@/lib/link'
import { simplifyUrl } from '@/lib/url'
import { SecondaryPageLink } from '@/PageManager'
import { TRelayHealthResult } from '@/services/relay-health.service'
import { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

/** A relay worth adding, why it is suggested, and the word that adds it. */
export default function SuggestedRelay({
  url,
  why,
  health,
  onAdd
}: {
  url: string
  why?: ReactNode
  health?: TRelayHealthResult
  onAdd: () => void
}) {
  const { t } = useTranslation()

  return (
    <div className="q-line">
      <span>
        <SecondaryPageLink to={toRelay(url)} className="hover:underline">
          {simplifyUrl(url)}
        </SecondaryPageLink>
        {why && <span className="block text-muted-foreground">{why}</span>}
      </span>
      <div className="q-row">
        {health && <RelayHealthBadge url={url} result={health} />}
        <button
          type="button"
          className="q-w"
          onClick={onAdd}
          aria-label={t('Add {{name}}', { name: simplifyUrl(url), defaultValue: 'Add {{name}}' })}
        >
          {t('Add')}
        </button>
      </div>
    </div>
  )
}
