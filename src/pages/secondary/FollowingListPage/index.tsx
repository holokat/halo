import { complain } from '@/lib/ask'
import People from '@/components/Following/People'
import UnfollowWindow from '@/components/Following/UnfollowWindow'
import SearchInput from '@/components/SearchInput'
import { UserItemSkeleton } from '@/components/UserItem'
import { useFetchFollowings, useFetchLastActivity, useFetchProfile } from '@/hooks'
import { useProfileSearch } from '@/hooks/useProfileSearch'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import { formatPubkey, userIdToPubkey } from '@/lib/pubkey'
import { useFollowList } from '@/providers/FollowListProvider'
import { useNostr } from '@/providers/NostrProvider'
import '@/styles/following.css'
import { CSSProperties, forwardRef, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

const DAY = 24 * 60 * 60 * 1000

/** How long somebody has been quiet, in days. */
const QUIET = [
  { days: 30, label: '1 month' },
  { days: 90, label: '3 months' },
  { days: 180, label: '6 months' },
  { days: 365, label: 'A year' }
]

const FollowingListPage = forwardRef(({ id, index }: { id?: string; index?: number }, ref) => {
  const { t } = useTranslation()
  const { pubkey: accountPubkey } = useNostr()
  const { profile } = useFetchProfile(id)
  const pubkey = id ? (userIdToPubkey(id) ?? profile?.pubkey) : accountPubkey
  const isOwn = !!accountPubkey && pubkey === accountPubkey

  const title = useMemo(() => {
    const name =
      profile?.original_username?.trim() ||
      profile?.username?.trim() ||
      (pubkey ? formatPubkey(pubkey) : '')
    if (isOwn || !id || !name) return t('Following')
    return t("username's following", {
      username: name,
      defaultValue: "{{username}}'s following"
    })
  }, [id, isOwn, profile, pubkey, t])

  return (
    <SecondaryPageLayout ref={ref} index={index} title={title}>
      {isOwn ? <OwnList /> : <TheirList pubkey={pubkey} />}
    </SecondaryPageLayout>
  )
})
FollowingListPage.displayName = 'FollowingListPage'
export default FollowingListPage

function OwnList() {
  const { t } = useTranslation()
  const { followings, unfollowMultiple, restoreFollows } = useFollowList()
  const [search, setSearch] = useState('')
  const [days, setDays] = useState(0)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [isAsking, setIsAsking] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const { activity, isLoading } = useFetchLastActivity(followings, days > 0)
  const found = useProfileSearch(followings, search)

  const quietFor = (days: number) => {
    const before = Date.now() - days * DAY
    return (pubkey: string) => {
      const at = activity.get(pubkey)
      return !!at && at < before
    }
  }
  const quiet = days
    ? found.filter(quietFor(days)).sort((a, b) => (activity.get(a) ?? 0) - (activity.get(b) ?? 0))
    : []
  const unknown = days && !isLoading ? found.filter((pubkey) => activity.get(pubkey) === null) : []
  const shown = days ? quiet : found
  const leaving = followings.filter((pubkey) => picked.has(pubkey))
  const hasAll = shown.length > 0 && shown.every((pubkey) => picked.has(pubkey))

  const pick = (pubkey: string) =>
    setPicked((current) => {
      const next = new Set(current)
      if (!next.delete(pubkey)) next.add(pubkey)
      return next
    })

  const undo = async (tags: string[][]) => {
    try {
      await restoreFollows(tags)
    } catch (error) {
      complain(t('Follow failed'), error)
    }
  }

  const unfollow = async () => {
    setIsBusy(true)
    try {
      const removed = await unfollowMultiple(leaving)
      setPicked(new Set())
      if (!removed.length) return
      toast.success(
        t('Unfollowed {{count}} people', {
          count: removed.length,
          defaultValue_one: 'Unfollowed {{count}} person',
          defaultValue_other: 'Unfollowed {{count}} people'
        }),
        {
          duration: 12000,
          action: {
            label: t('Undo', { defaultValue: 'Undo' }),
            onClick: () => void undo(removed)
          }
        }
      )
    } catch (error) {
      complain(t('Unfollow failed'), error)
    } finally {
      setIsBusy(false)
    }
  }

  const filter = (value: number, label: string, count?: number) => (
    <button
      key={value}
      type="button"
      aria-pressed={days === value}
      onClick={() => {
        setDays(value)
        setPicked(new Set())
      }}
    >
      {label}
      {count !== undefined && <b>{count}</b>}
    </button>
  )

  return (
    <div className="f-page">
      <SearchInput
        placeholder={t('Search following...')}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="f-filters" role="group" aria-label={t('Filter by activity')}>
        {filter(0, t('Everyone', { defaultValue: 'Everyone' }), followings.length)}
        <div className="f-quiet">
          <span>{t('Quiet for', { defaultValue: 'Quiet for' })}</span>
          {QUIET.map(({ days: value, label }) =>
            filter(
              value,
              t(label, { defaultValue: label }),
              days && !isLoading ? followings.filter(quietFor(value)).length : undefined
            )
          )}
        </div>
      </div>

      {!!days && (
        <div className="f-say" role="status">
          {isLoading ? (
            <>
              <i
                className="f-ring"
                style={{ '--done': activity.size / followings.length } as CSSProperties}
              />
              <p>
                {t('Checked {{done}} of {{count}}', {
                  done: activity.size,
                  count: followings.length,
                  defaultValue: 'Checked {{done}} of {{count}}'
                })}
              </p>
            </>
          ) : (
            <p>
              {shown.length
                ? t('{{count}} people have gone quiet', {
                    count: shown.length,
                    defaultValue_one: '{{count}} person has gone quiet',
                    defaultValue_other: '{{count}} people have gone quiet'
                  })
                : t('Nobody has been quiet that long', {
                    defaultValue: 'Nobody has been quiet that long'
                  })}
            </p>
          )}
          {shown.length > 0 && !isLoading && (
            <button
              type="button"
              className="q-word"
              onClick={() => setPicked(new Set(hasAll ? [] : shown))}
            >
              {hasAll ? t('Clear') : t('Pick all', { defaultValue: 'Pick all' })}
            </button>
          )}
        </div>
      )}

      {/* A new filter starts at the top of its own list. */}
      <People
        key={`${days}-${search}`}
        pubkeys={shown}
        lastSeen={activity}
        picked={picked}
        onPick={pick}
      />

      {unknown.length > 0 && (
        <section>
          <h2>{t('No notes found', { defaultValue: 'No notes found' })}</h2>
          <p>
            {t('They may post on relays Halo can’t reach, so look before you unfollow them.', {
              defaultValue:
                'They may post on relays Halo can’t reach, so look before you unfollow them.'
            })}
          </p>
          <People pubkeys={unknown} picked={picked} onPick={pick} />
        </section>
      )}

      {leaving.length > 0 && (
        <div className="f-bar">
          <button
            type="button"
            className="f-go"
            disabled={isBusy}
            onClick={() => setIsAsking(true)}
          >
            {isBusy
              ? t('Unfollowing...')
              : t('Unfollow {{count}}', {
                  count: leaving.length,
                  defaultValue: 'Unfollow {{count}}'
                })}
          </button>
          <button type="button" className="q-w" onClick={() => setPicked(new Set())}>
            {t('Cancel')}
          </button>
        </div>
      )}
      <UnfollowWindow
        pubkeys={leaving}
        open={isAsking}
        onOpenChange={setIsAsking}
        onConfirm={() => void unfollow()}
      />
    </div>
  )
}

function TheirList({ pubkey }: { pubkey?: string | null }) {
  const { t } = useTranslation()
  const { pubkey: accountPubkey, checkLogin } = useNostr()
  const { followings, isFetching } = useFetchFollowings(pubkey)
  const { followings: own, followMultiple } = useFollowList()
  const [search, setSearch] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const found = useProfileSearch(followings, search)
  const unfollowed = accountPubkey
    ? followings.filter((one) => one !== accountPubkey && !own.includes(one))
    : []

  const followAll = () =>
    checkLogin(async () => {
      setIsBusy(true)
      try {
        await followMultiple(unfollowed)
        toast.success(t('Successfully followed {{count}} users', { count: unfollowed.length }))
      } catch (error) {
        complain(t('Follow all failed'), error)
      } finally {
        setIsBusy(false)
      }
    })

  return (
    <div className="f-page">
      <SearchInput
        placeholder={t('Search following...')}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {unfollowed.length > 0 && (
        <div className="f-filters">
          <button type="button" onClick={() => void followAll()} disabled={isBusy}>
            {isBusy
              ? t('Following all...')
              : t('Follow All ({{count}})', { count: unfollowed.length })}
          </button>
        </div>
      )}
      {isFetching && !followings.length ? (
        Array.from({ length: 6 }, (_, i) => <UserItemSkeleton key={i} />)
      ) : (
        <People key={search} pubkeys={found} />
      )}
    </div>
  )
}
