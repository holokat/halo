import { IconPlusMedium } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPlusMedium'
import RelayIcon from '@/components/RelayIcon'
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
      <SecondaryPageLink to={toRelay(url)} className="s-relay">
        <RelayIcon url={url} className="size-8" />
        <span>
          {simplifyUrl(url)}
          {why && <span className="block text-muted-foreground">{why}</span>}
        </span>
      </SecondaryPageLink>
      <div className="q-row">
        {health && <RelayHealthBadge url={url} result={health} />}
        <button
          type="button"
          className="s-remove"
          title={t('Add')}
          onClick={onAdd}
          aria-label={t('Add {{name}}', { name: simplifyUrl(url), defaultValue: 'Add {{name}}' })}
        >
          <IconPlusMedium />
        </button>
      </div>
    </div>
  )
}
