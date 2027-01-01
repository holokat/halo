import Tabs from '@/components/Tabs'
import ListNotes from '@/components/ListNotes'
import ProfileList from '@/components/ProfileList'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import { useLists, TStarterPack } from '@/providers/ListsProvider'
import { useSecondaryPage } from '@/PageManager'
import { toEditList } from '@/lib/link'
import { forwardRef, useMemo, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ExtendedKind, BIG_RELAY_URLS } from '@/constants'
import { toast } from 'sonner'
import { useNostr } from '@/providers/NostrProvider'
import Username from '@/components/Username'
import UserAvatar from '@/components/UserAvatar'
import client from '@/services/client.service'
import { Event, nip19 } from 'nostr-tools'
import { useFollowList } from '@/providers/FollowListProvider'
import ShareListDialog from '@/components/ShareListDialog'
import RelayFetchState from '@/components/RelayFetchState'

type ListPageProps = {
  index?: number
  listId: string // Can be just "d-tag" for own lists or "pubkey:d-tag" for others' lists
}

const ListPage = forwardRef<HTMLDivElement, ListPageProps>(({ index, listId }, ref) => {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { lists, isLoading: isLoadingMyLists } = useLists()
  const { pubkey: myPubkey, checkLogin } = useNostr()
  const { followings, followMultiple } = useFollowList()
  const [externalList, setExternalList] = useState<TStarterPack | null>(null)
  const [isLoadingExternal, setIsLoadingExternal] = useState(false)
  const [isSlowLoadingExternal, setIsSlowLoadingExternal] = useState(false)
  const [externalFetchAttempt, setExternalFetchAttempt] = useState(0)
  const [isFollowingAll, setIsFollowingAll] = useState(false)
  const [activeTab, setActiveTab] = useState('notes')
  const [shareDialogOpen, setShareDialogOpen] = useState(false)

  // Parse listId - could be "d-tag" or "pubkey:d-tag"
  const { ownerPubkey, dTag } = useMemo(() => {
    if (/^[0-9a-f]{64}:/.test(listId)) {
      const split = listId.indexOf(':')
      return { ownerPubkey: listId.slice(0, split), dTag: listId.slice(split + 1) }
    }
    return { ownerPubkey: myPubkey, dTag: listId }
  }, [listId, myPubkey])

  const isOwnList = ownerPubkey === myPubkey

  // Try to find in own lists first
  const list = lists.find((l) => l.id === dTag)

  // Fetch external list if not found in own lists
  useEffect(() => {
    const fetchExternalList = async () => {
      if (isOwnList || list || !ownerPubkey || !dTag) return

      setIsLoadingExternal(true)
      setIsSlowLoadingExternal(false)
      const slowLoadingTimer = setTimeout(() => {
        setIsSlowLoadingExternal(true)
      }, 3500)
      try {
        const events = await client.fetchEvents(BIG_RELAY_URLS.slice(0, 5), {
          kinds: [ExtendedKind.STARTER_PACK],
          authors: [ownerPubkey],
          '#d': [dTag],
          limit: 1
        })

        if (events.length > 0) {
          const event = events[0]
          const parsedList = parseStarterPackEvent(event)
          setExternalList(parsedList)
        }
      } catch (error) {
        console.error('Failed to fetch external list:', error)
      } finally {
        clearTimeout(slowLoadingTimer)
        setIsLoadingExternal(false)
      }
    }

    fetchExternalList()
  }, [ownerPubkey, dTag, isOwnList, list, externalFetchAttempt])

  const parseStarterPackEvent = (event: Event): TStarterPack => {
    const dTag = event.tags.find((tag) => tag[0] === 'd')?.[1] || ''
    const title = event.tags.find((tag) => tag[0] === 'title')?.[1] || 'Untitled List'
    const description = event.tags.find((tag) => tag[0] === 'description')?.[1]
    const image = event.tags.find((tag) => tag[0] === 'image')?.[1]
    const pubkeys = event.tags.filter((tag) => tag[0] === 'p').map((tag) => tag[1])

    return {
      id: dTag,
      title,
      description,
      image,
      pubkeys,
      event
    }
  }

  const displayList = list || externalList

  // Calculate unfollowed users
  const unfollowedUsers = useMemo(() => {
    if (!displayList || !myPubkey) return []
    return displayList.pubkeys.filter(
      (pubkey) => pubkey !== myPubkey && !followings.includes(pubkey)
    )
  }, [displayList, followings, myPubkey])

  const handleEdit = () => {
    if (isOwnList) {
      push(toEditList(dTag))
    } else {
      toast.info(t('You can only edit your own lists'))
    }
  }

  const handleFollowAll = async () => {
    checkLogin(async () => {
      if (unfollowedUsers.length === 0) {
        toast.info(t('You are already following everyone in this list'))
        return
      }

      setIsFollowingAll(true)
      try {
        // Follow all users in a single operation
        await followMultiple(unfollowedUsers)

        const count = unfollowedUsers.length
        const word = count === 1 ? t('user') : t('users')
        toast.success(t('Followed {{count}} {{word}}', { count, word }))
      } catch (error) {
        console.error('Failed to follow all:', error)
        toast.error(t('Failed to follow all users'))
      } finally {
        setIsFollowingAll(false)
      }
    })
  }

  const isLoading = isLoadingMyLists || isLoadingExternal

  if (isLoading) {
    if (isSlowLoadingExternal && !list && !externalList) {
      return (
        <SecondaryPageLayout ref={ref} index={index}>
          <RelayFetchState
            mode="slow"
            relayCount={BIG_RELAY_URLS.slice(0, 5).length}
            onRetry={() => setExternalFetchAttempt((prev) => prev + 1)}
            className="h-64"
          />
        </SecondaryPageLayout>
      )
    }

    return (
      <SecondaryPageLayout ref={ref} index={index}>
        <RelayFetchState
          mode="loading"
          relayCount={isLoadingExternal ? BIG_RELAY_URLS.slice(0, 5).length : undefined}
          onRetry={
            isLoadingExternal ? () => setExternalFetchAttempt((prev) => prev + 1) : undefined
          }
          className="h-64"
        />
      </SecondaryPageLayout>
    )
  }

  if (!displayList) {
    return (
      <SecondaryPageLayout ref={ref} index={index} title={t('List Not Found')}>
        <RelayFetchState
          mode="not-found"
          relayCount={BIG_RELAY_URLS.slice(0, 5).length}
          onRetry={() => setExternalFetchAttempt((prev) => prev + 1)}
          className="h-64"
        />
      </SecondaryPageLayout>
    )
  }

  return (
    <SecondaryPageLayout
      ref={ref}
      index={index}
      title={displayList.title}
      controls={
        <>
          {myPubkey && unfollowedUsers.length > 0 && (
            <button
              type="button"
              className="q-act"
              onClick={handleFollowAll}
              disabled={isFollowingAll}
            >
              {isFollowingAll
                ? t('Following...')
                : t('Follow all {{count}}', {
                    count: unfollowedUsers.length,
                    defaultValue: 'Follow all {{count}}'
                  })}
            </button>
          )}
          <button type="button" className="q-w" onClick={() => setShareDialogOpen(true)}>
            {t('Share')}
          </button>
          {isOwnList && (
            <button type="button" className="q-w" onClick={handleEdit}>
              {t('Edit')}
            </button>
          )}
        </>
      }
    >
      <div className="q-col pb-2">
        <span className="q-by">
          {t('{{count}} people', {
            count: displayList.pubkeys.length,
            defaultValue_one: '{{count}} person',
            defaultValue: '{{count}} people'
          })}
          {ownerPubkey && !isOwnList && (
            <>
              <span>{t('by', { defaultValue: 'by' })}</span>
              <UserAvatar userId={ownerPubkey} size="xSmall" />
              <Username userId={ownerPubkey} className="truncate" />
            </>
          )}
        </span>
        {displayList.description && (
          <p className="qr mt-3 whitespace-pre-wrap break-words">{displayList.description}</p>
        )}
      </div>

      {displayList.pubkeys.length === 0 ? (
        <div className="q-end">
          {t('No members in this list')}.{' '}
          {isOwnList && (
            <button type="button" className="q-word" onClick={handleEdit}>
              {t('Add Members')}
            </button>
          )}
        </div>
      ) : (
        <>
          <Tabs
            value={activeTab}
            tabs={[
              { value: 'notes', label: 'Notes' },
              { value: 'people', label: 'People' }
            ]}
            onTabChange={setActiveTab}
          />
          {activeTab === 'notes' ? (
            <ListNotes pubkeys={displayList.pubkeys} filterMutedNotes={false} />
          ) : (
            <ProfileList pubkeys={displayList.pubkeys} />
          )}
        </>
      )}

      {ownerPubkey && (
        <ShareListDialog
          open={shareDialogOpen}
          onOpenChange={setShareDialogOpen}
          listId={dTag}
          ownerPubkey={ownerPubkey}
          title={displayList.title}
          description={displayList.description}
          image={displayList.image}
          memberCount={displayList.pubkeys.length}
        />
      )}
    </SecondaryPageLayout>
  )
})
ListPage.displayName = 'ListPage'
export default ListPage
