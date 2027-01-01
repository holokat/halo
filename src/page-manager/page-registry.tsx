import { createRef } from 'react'
import NoteListPage from '@/pages/primary/NoteListPage'
import { lazyPart } from '@/lib/lazy-part'
import { type TPageRef } from '@/types'

// Home ships with the app. Every other page is fetched in the background once home is up.
const blank = <div className="min-h-screen" />
const ExplorePage = lazyPart<object, TPageRef>(
  () => import('@/pages/primary/ExplorePage') as any,
  blank
)
const ListsPage = lazyPart<object, TPageRef>(
  () => import('@/pages/primary/ListsPage') as any,
  blank
)
const LiveStreamsPage = lazyPart<object, TPageRef>(
  () => import('@/pages/primary/LiveStreamsPage') as any,
  blank
)
const MePage = lazyPart<object, TPageRef>(() => import('@/pages/primary/MePage') as any, blank)
const NotificationListPage = lazyPart<object, TPageRef>(
  () => import('@/pages/primary/NotificationListPage') as any,
  blank
)
const ProfilePage = lazyPart<object, TPageRef>(
  () => import('@/pages/primary/ProfilePage') as any,
  blank
)
const ReadsPage = lazyPart<object, TPageRef>(
  () => import('@/pages/primary/ReadsPage') as any,
  blank
)
const RelayPage = lazyPart<object, TPageRef>(
  () => import('@/pages/primary/RelayPage') as any,
  blank
)
const SearchPage = lazyPart<object, TPageRef>(
  () => import('@/pages/primary/SearchPage') as any,
  blank
)

export const preloadPrimaryPages = () =>
  Promise.all(
    [
      NotificationListPage,
      ProfilePage,
      ExplorePage,
      ReadsPage,
      ListsPage,
      LiveStreamsPage,
      SearchPage,
      RelayPage,
      MePage
    ].map((page) => page.preload())
  )

export const PRIMARY_PAGE_REF_MAP = {
  home: createRef<TPageRef>(),
  reads: createRef<TPageRef>(),
  lists: createRef<TPageRef>(),
  explore: createRef<TPageRef>(),
  notifications: createRef<TPageRef>(),
  livestreams: createRef<TPageRef>(),
  me: createRef<TPageRef>(),
  profile: createRef<TPageRef>(),
  relay: createRef<TPageRef>(),
  search: createRef<TPageRef>()
}

export const PRIMARY_PAGE_MAP = {
  home: <NoteListPage ref={PRIMARY_PAGE_REF_MAP.home} />,
  reads: <ReadsPage ref={PRIMARY_PAGE_REF_MAP.reads} />,
  lists: <ListsPage ref={PRIMARY_PAGE_REF_MAP.lists} />,
  explore: <ExplorePage ref={PRIMARY_PAGE_REF_MAP.explore} />,
  notifications: <NotificationListPage ref={PRIMARY_PAGE_REF_MAP.notifications} />,
  livestreams: <LiveStreamsPage ref={PRIMARY_PAGE_REF_MAP.livestreams} />,
  me: <MePage ref={PRIMARY_PAGE_REF_MAP.me} />,
  profile: <ProfilePage ref={PRIMARY_PAGE_REF_MAP.profile} />,
  relay: <RelayPage ref={PRIMARY_PAGE_REF_MAP.relay} />,
  search: <SearchPage ref={PRIMARY_PAGE_REF_MAP.search} />
}

export type TPrimaryPageName = keyof typeof PRIMARY_PAGE_MAP
