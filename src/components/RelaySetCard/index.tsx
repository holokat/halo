import { simplifyUrl } from '@/lib/url'
import { TRelaySet } from '@/types'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function RelaySetCard({
  relaySet,
  select,
  onSelectChange
}: {
  relaySet: TRelaySet
  select: boolean
  onSelectChange: (select: boolean) => void
}) {
  const { t } = useTranslation()
  const [expand, setExpand] = useState(false)

  return (
    <div>
      <div className="q-line">
        <button
          type="button"
          role="checkbox"
          aria-checked={select}
          className="q-w"
          data-on={select}
          onClick={() => onSelectChange(!select)}
        >
          {relaySet.name}
        </button>
        <button
          type="button"
          className="q-w"
          aria-expanded={expand}
          onClick={() => setExpand((prev) => !prev)}
        >
          {t('n relays', { n: relaySet.relayUrls.length })}
        </button>
      </div>
      {expand && (
        <p className="break-words pb-3 text-muted-foreground">
          {relaySet.relayUrls
            .filter((url) => url && url.trim())
            .map((url) => simplifyUrl(url))
            .join(', ')}
        </p>
      )}
    </div>
  )
}
