import { useFetchFollowings } from '@/hooks'
import { toFollowingList } from '@/lib/link'
import { SecondaryPageLink } from '@/PageManager'
import { useFollowList } from '@/providers/FollowListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useTranslation } from 'react-i18next'

export default function Followings({ pubkey }: { pubkey: string }) {
  const { t } = useTranslation()
  const { pubkey: accountPubkey } = useNostr()
  const { followings: selfFollowings } = useFollowList()
  const { followings, isFetching } = useFetchFollowings(pubkey)
  const isSelf = accountPubkey === pubkey

  return (
    <SecondaryPageLink to={toFollowingList(pubkey)} className="q-w">
      {!isSelf && isFetching
        ? t('Following')
        : t('Follows {{count}}', {
            count: (isSelf ? selfFollowings : followings).length,
            defaultValue: 'Follows {{count}}'
          })}
    </SecondaryPageLink>
  )
}
