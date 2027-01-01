import BackArrow from '@/components/BackArrow'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import PrimaryPageLayout from '@/layouts/PrimaryPageLayout'
import { useNostr } from '@/providers/NostrProvider'
import { useSecondaryPage } from '@/PageManager'
import { useLists } from '@/providers/ListsProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { TPageRef } from '@/types'
import { toCreateList, toEditList } from '@/lib/link'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import client from '@/services/client.service'
import { ExtendedKind, BIG_RELAY_URLS } from '@/constants'
import { Event } from 'nostr-tools'
import { TStarterPack } from '@/providers/ListsProvider'
import ListNotes from '@/components/ListNotes'
import { useFollowList } from '@/providers/FollowListProvider'
import localStorageService from '@/services/local-storage.service'
import ProfileList from '@/components/ProfileList'
import SearchInput from '@/components/SearchInput'
import Tabs from '@/components/Tabs'
import ShareListDialog from '@/components/ShareListDialog'

const ListsPage = forwardRef((_, ref) => {
  const { t } = useTranslation()
  const layoutRef = useRef<TPageRef>(null)
  const { pubkey, checkLogin } = useNostr()
  const { push } = useSecondaryPage()
  const { lists, isLoading: isLoadingMyLists, deleteList, fetchLists } = useLists()
  const { followings, followMultiple } = useFollowList()
  const { isSmallScreen } = useScreenSize()
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<TStarterPack[]>([])
  const [allPublicLists, setAllPublicLists] = useState<TStarterPack[]>([])
  const [isLoadingPublicLists, setIsLoadingPublicLists] = useState(false)
  const [listToDelete, setListToDelete] = useState<string | null>(null)
  const [selectedList, setSelectedList] = useState<TStarterPack | null>(null)
  const [favoriteLists, setFavoriteLists] = useState<string[]>([])
  const [activeTab, setActiveTab] = useState('notes')
  const [followedLists, setFollowedLists] = useState<Set<string>>(new Set())
  const [shareDialogOpen, setShareDialogOpen] = useState(false)

  useImperativeHandle(ref, () => layoutRef.current)

  useEffect(() => {
    if (pubkey) {
      fetchLists()
    }
  }, [pubkey])

  useEffect(() => {
    setFavoriteLists(localStorageService.getFavoriteLists(pubkey))
  }, [pubkey])

  // Fetch public starter packs from relays on mount
  useEffect(() => {
    const fetchPublicLists = async () => {
      setIsLoadingPublicLists(true)
      try {
        // Fetch recent starter pack events from big relays
        const events = await client.fetchEvents(BIG_RELAY_URLS.slice(0, 5), {
          kinds: [ExtendedKind.STARTER_PACK],
          limit: 50
        })

        const parsedLists: TStarterPack[] = events.map((event) => parseStarterPackEvent(event))

        // Sort by event creation time (most recent first)
        parsedLists.sort((a, b) => b.event.created_at - a.event.created_at)

        // Remove duplicates (same author + d-tag)
        const uniqueLists = parsedLists.filter(
          (list, index, self) =>
            index ===
            self.findIndex((l) => l.event.pubkey === list.event.pubkey && l.id === list.id)
        )

        setAllPublicLists(uniqueLists)
      } catch (error) {
        console.error('Failed to fetch public lists:', error)
      } finally {
        setIsLoadingPublicLists(false)
      }
    }

    fetchPublicLists()
  }, [])

  // Search functionality
  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([])
      return
    }

    setIsSearching(true)

    const searchInLists = () => {
      const query = searchQuery.toLowerCase()
      const filtered = allPublicLists.filter((list) => {
        return (
          list.title.toLowerCase().includes(query) ||
          list.description?.toLowerCase().includes(query)
        )
      })
      setSearchResults(filtered)
      setIsSearching(false)
    }

    const debounce = setTimeout(searchInLists, 300)
    return () => clearTimeout(debounce)
  }, [searchQuery, allPublicLists])

  const parseStarterPackEvent = (event: Event): TStarterPack => {
    const dTag = event.tags.find((tag) => tag[0] === 'd')?.[1] || ''
    const title = event.tags.find((tag) => tag[0] === 'title')?.[1] || 'Untitled List'
    const description = event.tags.find((tag) => tag[0] === 'description')?.[1]
    const image = event.tags.find((tag) => tag[0] === 'image')?.[1]
    const pubkeys = event.tags?.filter((tag) => tag[0] === 'p').map((tag) => tag[1]) || []

    return {
      id: dTag,
      title,
      description,
      image,
      pubkeys,
      event
    }
  }

  const handleCreateList = () => {
    if (!pubkey) {
      checkLogin()
      return
    }
    push(toCreateList())
  }

  const openList = (list: TStarterPack) => {
    setSelectedList(list)
    setActiveTab('notes')
    layoutRef.current?.scrollToTop('instant')
  }

  const confirmDelete = async () => {
    if (!listToDelete) return

    const { unwrap } = toast.promise(deleteList(listToDelete), {
      loading: t('Deleting list...'),
      success: t('List deleted!'),
      error: (err) => t('Failed to delete list: {{error}}', { error: err.message })
    })
    await unwrap()
    if (selectedList?.id === listToDelete) setSelectedList(null)
    setListToDelete(null)
  }

  const followAll = async (list: TStarterPack) => {
    if (!pubkey) {
      checkLogin()
      return
    }
    const members = Array.isArray(list.pubkeys) ? list.pubkeys : []
    if (!members.length) {
      toast.error(t('No members to follow'))
      return
    }
    const current = Array.isArray(followings) ? followings : []
    const pubkeysToFollow = members.filter((pk) => pk && !current.includes(pk) && pk !== pubkey)
    if (!pubkeysToFollow.length) {
      toast.info(t('You are already following everyone in this list'))
      return
    }
    const { unwrap } = toast.promise(
      (async () => {
        await followMultiple(pubkeysToFollow)
        setFollowedLists((prev) => new Set(prev).add(keyOf(list)))
      })(),
      {
        loading: t('Following {{count}} users...', { count: pubkeysToFollow.length }),
        success: t('Successfully followed {{count}} users!', { count: pubkeysToFollow.length }),
        error: (err) => t('Failed to follow users: {{error}}', { error: err.message })
      }
    )
    await unwrap()
  }

  const toggleFavorite = (list: TStarterPack) => {
    const listKey = keyOf(list)
    if (localStorageService.isFavoriteList(listKey, pubkey)) {
      localStorageService.removeFavoriteList(listKey, pubkey)
    } else {
      localStorageService.addFavoriteList(listKey, pubkey)
    }
    setFavoriteLists(localStorageService.getFavoriteLists(pubkey))
  }

  const actions = (list: TStarterPack) => {
    const isOwned = list.event.pubkey === pubkey
    const isFavorite = favoriteLists.includes(keyOf(list))
    return (
      <>
        {!isOwned && (
          <button
            type="button"
            className="q-w"
            data-on={followedLists.has(keyOf(list))}
            onClick={() => followAll(list)}
          >
            {followedLists.has(keyOf(list)) ? t('Followed') : t('Follow all')}
          </button>
        )}
        <button
          type="button"
          className="q-w"
          aria-pressed={isFavorite}
          data-on={isFavorite}
          onClick={() => toggleFavorite(list)}
        >
          {isFavorite ? t('Favorite', { defaultValue: 'Favorite' }) : t('Add to favorites')}
        </button>
        {isOwned && (
          <>
            <button type="button" className="q-w" onClick={() => push(toEditList(list.id))}>
              {t('Edit')}
            </button>
            <button type="button" className="q-w" onClick={() => setListToDelete(list.id)}>
              {t('Delete')}
            </button>
          </>
        )}
      </>
    )
  }

  const byline = (list: TStarterPack) => (
    <span className="q-by">
      {t('{{count}} people', {
        count: list.pubkeys?.length ?? 0,
        defaultValue_one: '{{count}} person',
        defaultValue: '{{count}} people'
      })}
      {list.event.pubkey !== pubkey && (
        <>
          <span>{t('by', { defaultValue: 'by' })}</span>
          <UserAvatar userId={list.event.pubkey} size="xSmall" />
          <Username userId={list.event.pubkey} className="truncate" />
        </>
      )}
    </span>
  )

  const renderLists = (items: TStarterPack[]) =>
    [...items]
      .sort((a, b) => b.event.created_at - a.event.created_at)
      .map((list) => (
        <article key={keyOf(list)} className="q-list">
          {list.image ? (
            <img src={list.image} alt="" loading="lazy" />
          ) : (
            <div className="q-list-blank" aria-hidden="true" />
          )}
          <div>
            <h3>
              <button type="button" className="text-start" onClick={() => openList(list)}>
                {list.title}
              </button>
            </h3>
            {byline(list)}
            {list.description && <p className="line-clamp-2">{list.description}</p>}
            <div className="q-row mt-1">{actions(list)}</div>
          </div>
        </article>
      ))

  let content: React.ReactNode

  if (selectedList) {
    const members = (Array.isArray(selectedList.pubkeys) ? selectedList.pubkeys : []).filter(
      (pk) => typeof pk === 'string' && pk.length > 0
    )
    content = (
      <>
        <div className="q-col pb-2">
          {byline(selectedList)}
          {selectedList.description && (
            <p className="qr mt-3 whitespace-pre-wrap break-words">{selectedList.description}</p>
          )}
          <div className="q-row">
            {actions(selectedList)}
            {members.length > 0 && (
              <button type="button" className="q-w" onClick={() => setShareDialogOpen(true)}>
                {t('Share')}
              </button>
            )}
          </div>
        </div>
        {members.length === 0 ? (
          <div className="q-end">
            {t('No members in this list')}.{' '}
            {selectedList.event.pubkey === pubkey && (
              <button
                type="button"
                className="q-word"
                onClick={() => push(toEditList(selectedList.id))}
              >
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
              <ListNotes pubkeys={members} />
            ) : (
              <ProfileList pubkeys={members} />
            )}
          </>
        )}
      </>
    )
  } else if (!pubkey) {
    content = (
      <div className="q-end">
        {t('Lists are groups of people you can read together.', {
          defaultValue: 'Lists are groups of people you can read together.'
        })}{' '}
        <button type="button" className="q-word" onClick={() => checkLogin()}>
          {t('Log in to make one', { defaultValue: 'Log in to make one' })}
        </button>
      </div>
    )
  } else {
    const query = searchQuery.trim()
    const known = [...(lists ?? []), ...allPublicLists]
    const favorites = favoriteLists
      .map((key) => known.find((list) => keyOf(list) === key))
      .filter((list): list is TStarterPack => !!list)
    const own = (lists ?? []).filter((list) => !favoriteLists.includes(keyOf(list)))
    const others = allPublicLists.filter(
      (list) => !favoriteLists.includes(keyOf(list)) && list.event.pubkey !== pubkey
    )
    const groups: [string, TStarterPack[]][] = query
      ? [[t('Search Results'), searchResults]]
      : [
          [t('Favorites'), favorites],
          [t('My Lists'), own],
          [t('Made by others', { defaultValue: 'Made by others' }), others]
        ]
    const isLoading = isSearching || isLoadingMyLists || isLoadingPublicLists

    content = (
      <>
        <div className="q-col">
          <SearchInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Search lists...')}
          />
        </div>
        {groups.map(
          ([title, items]) =>
            items.length > 0 && (
              <section key={title} className="q-set">
                <h2>{title}</h2>
                {renderLists(items)}
              </section>
            )
        )}
        {groups.every(([, items]) => !items.length) && (
          <div className="q-end" role="status">
            {isLoading
              ? t('Looking for lists', { defaultValue: 'Looking for lists' })
              : query
                ? t('No list matches that.', { defaultValue: 'No list matches that.' })
                : t('No lists yet. Make the first one.', {
                    defaultValue: 'No lists yet. Make the first one.'
                  })}
          </div>
        )}
      </>
    )
  }

  return (
    <PrimaryPageLayout
      pageName="lists"
      ref={layoutRef}
      title={selectedList ? selectedList.title : t('Lists')}
      left={
        selectedList ? (
          <BackArrow
            label={t('All lists', { defaultValue: 'All lists' })}
            onClick={() => setSelectedList(null)}
          />
        ) : undefined
      }
      controls={
        selectedList ? (
          isSmallScreen && (
            <BackArrow
              label={t('All lists', { defaultValue: 'All lists' })}
              onClick={() => setSelectedList(null)}
            />
          )
        ) : (
          <button type="button" className="q-word" onClick={handleCreateList}>
            {t('Make a list', { defaultValue: 'Make a list' })}
          </button>
        )
      }
    >
      {content}

      <AlertDialog open={!!listToDelete} onOpenChange={(open) => !open && setListToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Delete List?')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('This action cannot be undone. This will permanently delete the list.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>{t('Delete')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {selectedList && (
        <ShareListDialog
          open={shareDialogOpen}
          onOpenChange={setShareDialogOpen}
          listId={selectedList.id}
          ownerPubkey={selectedList.event.pubkey}
          title={selectedList.title}
          description={selectedList.description}
          image={selectedList.image}
          memberCount={selectedList.pubkeys.length}
        />
      )}
    </PrimaryPageLayout>
  )
})

ListsPage.displayName = 'ListsPage'
export default ListsPage

const keyOf = (list: TStarterPack) => `${list.event.pubkey}:${list.id}`
