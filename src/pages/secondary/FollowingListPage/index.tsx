import ProfileList from '@/components/ProfileList'
import SearchInput from '@/components/SearchInput'
import { useFetchFollowings, useFetchProfile, useFetchLastActivity } from '@/hooks'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import { formatPubkey } from '@/lib/pubkey'
import { useFollowList } from '@/providers/FollowListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { forwardRef, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

type InactivityFilter = 'all' | '30' | '60' | '90' | '180' | '365'

const INACTIVITY: { value: InactivityFilter; label: string }[] = [
  { value: 'all', label: 'Everyone' },
  { value: '30', label: 'Quiet for a month' },
  { value: '60', label: '2 months' },
  { value: '90', label: '3 months' },
  { value: '180', label: '6 months' },
  { value: '365', label: 'A year' }
]

const FollowingListPage = forwardRef(({ id, index }: { id?: string; index?: number }, ref) => {
  const { t } = useTranslation()
  const { pubkey: accountPubkey, checkLogin, publish, updateFollowListEvent } = useNostr()
  const { profile } = useFetchProfile(id)
  const { followings: myFollowings, followMultiple } = useFollowList()

  // Determine the target pubkey (either from id param or current user)
  const targetPubkey = useMemo(() => {
    if (id) {
      return profile?.pubkey
    }
    return accountPubkey
  }, [id, profile?.pubkey, accountPubkey])

  // Fetch followings for the target pubkey
  const { followings: theirFollowings } = useFetchFollowings(targetPubkey)

  const [searchQuery, setSearchQuery] = useState('')
  const [isFollowingAll, setIsFollowingAll] = useState(false)
  const [inactivityFilter, setInactivityFilter] = useState<InactivityFilter>('all')
  const [isUnfollowingInactive, setIsUnfollowingInactive] = useState(false)

  // Check if viewing someone else's following list
  const isViewingOthers = useMemo(() => {
    return targetPubkey && accountPubkey && targetPubkey !== accountPubkey
  }, [targetPubkey, accountPubkey])
  const followingTitle = useMemo(() => {
    if (!id) {
      return t('Following')
    }

    const displayName =
      profile?.original_username?.trim() ||
      profile?.username?.trim() ||
      (targetPubkey ? formatPubkey(targetPubkey) : '')

    if (!displayName) {
      return t('Following')
    }

    return t("username's following", {
      username: displayName,
      defaultValue: "{{username}}'s following"
    })
  }, [id, profile?.original_username, profile?.username, targetPubkey, t])

  // Determine which list to use (viewing own list or someone else's)
  const displayFollowings = useMemo(() => {
    // When viewing own list (no id param), use myFollowings from FollowListProvider
    // When viewing others' list, use theirFollowings from fetch
    if (!id && accountPubkey) {
      return myFollowings
    }
    return theirFollowings
  }, [id, accountPubkey, myFollowings, theirFollowings])

  // Only fetch activity data when filter is not 'all'
  const shouldFetchActivity = inactivityFilter !== 'all'
  const { activityMap, isLoading: isLoadingActivity } = useFetchLastActivity(
    displayFollowings,
    shouldFetchActivity
  )

  // Filter users based on inactivity
  const filteredFollowings = useMemo(() => {
    if (inactivityFilter === 'all') {
      return displayFollowings
    }

    if (!shouldFetchActivity || activityMap.size === 0) {
      return displayFollowings
    }

    const daysThreshold = parseInt(inactivityFilter)

    return displayFollowings.filter((pubkey) => {
      const activity = activityMap.get(pubkey)

      // Keep showing users while their data is loading to avoid flickering
      if (!activity || activity.isLoading) {
        return true // Changed: show while loading instead of hiding
      }

      // If no posts found, consider them inactive
      if (activity.daysSinceLastPost === null) {
        return true
      }

      return activity.daysSinceLastPost >= daysThreshold
    })
  }, [displayFollowings, inactivityFilter, activityMap, shouldFetchActivity])

  // Filter out already followed users (for viewing others' lists)
  const unfollowedUsers = useMemo(() => {
    if (!isViewingOthers) return []
    return theirFollowings.filter((pubkey) => !myFollowings.includes(pubkey))
  }, [theirFollowings, myFollowings, isViewingOthers])

  const handleFollowAll = async () => {
    checkLogin(async () => {
      if (unfollowedUsers.length === 0) {
        toast.info(t('You are already following everyone in this list'))
        return
      }

      setIsFollowingAll(true)
      try {
        await followMultiple(unfollowedUsers)
        toast.success(t('Successfully followed {{count}} users', { count: unfollowedUsers.length }))
      } catch (error) {
        toast.error(t('Follow all failed') + ': ' + (error as Error).message)
      } finally {
        setIsFollowingAll(false)
      }
    })
  }

  const handleUnfollowInactive = async () => {
    checkLogin(async () => {
      if (filteredFollowings.length === 0) {
        toast.info(t('No inactive users to unfollow'))
        return
      }

      const confirmed = confirm(
        t('Are you sure you want to unfollow {{count}} inactive users?', {
          count: filteredFollowings.length
        })
      )

      if (!confirmed) return

      setIsUnfollowingInactive(true)
      try {
        // Fetch current follow list
        const clientService = (await import('@/services/client.service')).default
        const followListEvent = await clientService.fetchFollowListEvent(accountPubkey!, {
          refresh: true
        })

        if (!followListEvent) {
          toast.error(t('Could not fetch follow list'))
          return
        }

        // Create new follow list without the inactive users
        const { createFollowListDraftEvent } = await import('@/lib/draft-event')

        const newTags = followListEvent.tags.filter(
          ([tagName, tagValue]) => tagName !== 'p' || !filteredFollowings.includes(tagValue)
        )

        const newFollowListDraftEvent = createFollowListDraftEvent(newTags, followListEvent.content)
        const newFollowListEvent = await publish(newFollowListDraftEvent)
        await updateFollowListEvent(newFollowListEvent)

        toast.success(
          t('Successfully unfollowed {{count}} inactive users', {
            count: filteredFollowings.length
          })
        )

        // Reset filter after unfollowing
        setInactivityFilter('all')
      } catch (error) {
        toast.error(t('Unfollow failed') + ': ' + (error as Error).message)
      } finally {
        setIsUnfollowingInactive(false)
      }
    })
  }

  return (
    <SecondaryPageLayout ref={ref} index={index} title={followingTitle}>
      <div className="q-col">
        <SearchInput
          placeholder={t('Search following...')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        {isViewingOthers && unfollowedUsers.length > 0 && (
          <div className="q-row">
            <button
              type="button"
              className="q-word"
              onClick={handleFollowAll}
              disabled={isFollowingAll}
            >
              {isFollowingAll
                ? t('Following all...')
                : t('Follow All ({{count}})', { count: unfollowedUsers.length })}
            </button>
          </div>
        )}
        {!isViewingOthers && (
          <div className="q-row" role="group" aria-label={t('Filter by activity')}>
            {INACTIVITY.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className="q-w"
                aria-pressed={inactivityFilter === value}
                data-on={inactivityFilter === value}
                onClick={() => setInactivityFilter(value)}
              >
                {t(label, { defaultValue: label })}
              </button>
            ))}
          </div>
        )}
        {inactivityFilter !== 'all' && (
          <p className="mt-3 text-muted-foreground" role="status">
            {isLoadingActivity
              ? t('Checking when they last posted', {
                  defaultValue: 'Checking when they last posted'
                })
              : filteredFollowings.length > 0
                ? t('Some of them may still be posting on relays you don’t use.', {
                    defaultValue: 'Some of them may still be posting on relays you don’t use.'
                  })
                : t('Everyone you follow has posted in that time.', {
                    defaultValue: 'Everyone you follow has posted in that time.'
                  })}{' '}
            {!isLoadingActivity && filteredFollowings.length > 0 && (
              <button
                type="button"
                className="q-word"
                onClick={handleUnfollowInactive}
                disabled={isUnfollowingInactive}
              >
                {isUnfollowingInactive
                  ? t('Unfollowing...')
                  : t('Unfollow All ({{count}})', { count: filteredFollowings.length })}
              </button>
            )}
          </p>
        )}
      </div>

      <ProfileList
        pubkeys={filteredFollowings}
        searchQuery={searchQuery}
        activityMap={shouldFetchActivity ? activityMap : undefined}
        showLastActivity={inactivityFilter !== 'all'}
      />
    </SecondaryPageLayout>
  )
})
FollowingListPage.displayName = 'FollowingListPage'
export default FollowingListPage
