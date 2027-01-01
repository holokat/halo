import SaveRelayDropdownMenu from '@/components/SaveRelayDropdownMenu'
import { simplifyUrl } from '@/lib/url'
import { SecondaryPageLink } from '@/PageManager'
import { useFetchRelayList } from '@/hooks'
import { toRelay } from '@/lib/link'
import { userIdToPubkey } from '@/lib/pubkey'
import { TMailboxRelay } from '@/types'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import RelayHealthBadge from '../RelayHealthBadge'

export default function OthersRelayList({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const pubkey = useMemo(() => userIdToPubkey(userId), [userId])
  const { relayList, isFetching } = useFetchRelayList(pubkey)

  if (isFetching) {
    return (
      <p className="text-muted-foreground" role="status">
        {t('loading...')}
      </p>
    )
  }

  if (relayList.originalRelays.length === 0) {
    return (
      <p className="q-end">
        {t('No relays listed yet.', { defaultValue: 'No relays listed yet.' })}
      </p>
    )
  }

  return (
    <div>
      {relayList.originalRelays.map((relay, index) => (
        <RelayItem key={`read-${relay.url}-${index}`} relay={relay} />
      ))}
    </div>
  )
}

function RelayItem({ relay }: { relay: TMailboxRelay }) {
  const { t } = useTranslation()
  const { url, scope } = relay

  return (
    <div className="q-line">
      <span>
        <SecondaryPageLink to={toRelay(url)} className="hover:underline">
          {simplifyUrl(url)}
        </SecondaryPageLink>
        <span className="block text-muted-foreground">
          {scope === 'both'
            ? t('Reads and posts here', { defaultValue: 'Reads and posts here' })
            : scope === 'read'
              ? t('Reads here', { defaultValue: 'Reads here' })
              : t('Posts here', { defaultValue: 'Posts here' })}
        </span>
      </span>
      <div className="q-row">
        <RelayHealthBadge url={url} />
        <SaveRelayDropdownMenu urls={[url]} />
      </div>
    </div>
  )
}
