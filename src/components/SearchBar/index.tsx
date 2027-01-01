import SearchInput from '@/components/SearchInput'
import { useSearchProfiles } from '@/hooks'
import useModalRegistration from '@/hooks/useModalRegistration'
import { toNote } from '@/lib/link'
import { randomString } from '@/lib/random'
import { useSecondaryPage } from '@/PageManager'
import { TSearchParams } from '@/types'
import { nip19 } from 'nostr-tools'
import {
  forwardRef,
  ReactNode,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState
} from 'react'
import { useTranslation } from 'react-i18next'
import UserItem, { UserItemSkeleton } from '../UserItem'

const SearchBar = forwardRef<
  TSearchBarRef,
  {
    input: string
    setInput: (input: string) => void
    onSearch: (params: TSearchParams | null) => void
    className?: string
  }
>(({ input, setInput, onSearch, className }, ref) => {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const [debouncedInput, setDebouncedInput] = useState(input)
  const { profiles, isFetching: isFetchingProfiles } = useSearchProfiles(debouncedInput, 5)
  const [searching, setSearching] = useState(false)
  const [displayList, setDisplayList] = useState(false)
  const [selectableOptions, setSelectableOptions] = useState<TSearchParams[]>([])
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const id = useMemo(() => `search-${randomString()}`, [])

  useImperativeHandle(ref, () => ({
    focus: () => {
      searchInputRef.current?.focus()
    },
    blur: () => {
      searchInputRef.current?.blur()
    }
  }))

  useEffect(() => {
    if (!input) {
      onSearch(null)
    }
    setSelectedIndex(-1)
  }, [input])

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedInput(input)
    }, 500)

    return () => {
      clearTimeout(handler)
    }
  }, [input])

  const blur = () => {
    setSearching(false)
    searchInputRef.current?.blur()
  }

  const updateSearch = (params: TSearchParams) => {
    blur()

    if (params.type === 'note') {
      push(toNote(params.search))
    } else {
      onSearch(params)
    }
  }

  useEffect(() => {
    const search = input.trim()
    if (!search) return

    if (/^[0-9a-f]{64}$/.test(search)) {
      setSelectableOptions([
        { type: 'note', search },
        { type: 'profile', search }
      ])
      return
    }

    try {
      let id = search
      if (id.startsWith('nostr:')) {
        id = id.slice(6)
      }
      const { type } = nip19.decode(id)
      if (['nprofile', 'npub'].includes(type)) {
        setSelectableOptions([{ type: 'profile', search: id }])
        return
      }
      if (['nevent', 'naddr', 'note'].includes(type)) {
        setSelectableOptions([{ type: 'note', search: id }])
        return
      }
    } catch {
      // ignore
    }

    const hashtag = search.match(/[\p{L}\p{N}\p{M}]+/u)?.[0].toLowerCase() ?? ''

    setSelectableOptions([
      { type: 'notes', search },
      { type: 'hashtag', search: hashtag, input: `#${hashtag}` },
      ...profiles.map((profile) => ({
        type: 'profile',
        search: profile.npub,
        input: profile.username
      })),
      ...(profiles.length >= 5 ? [{ type: 'profiles', search }] : [])
    ] as TSearchParams[])
  }, [input, debouncedInput, profiles])

  const list = useMemo(() => {
    if (selectableOptions.length <= 0) {
      return null
    }

    return (
      <>
        {selectableOptions.map((option, index) => {
          if (option.type === 'note') {
            return (
              <NoteItem
                key={index}
                selected={selectedIndex === index}
                id={option.search}
                onClick={() => updateSearch(option)}
              />
            )
          }
          if (option.type === 'profile') {
            return (
              <ProfileItem
                key={index}
                selected={selectedIndex === index}
                userId={option.search}
                onClick={() => updateSearch(option)}
              />
            )
          }
          if (option.type === 'notes') {
            return (
              <NormalItem
                key={index}
                selected={selectedIndex === index}
                search={option.search}
                onClick={() => updateSearch(option)}
              />
            )
          }
          if (option.type === 'hashtag') {
            return (
              <HashtagItem
                key={index}
                selected={selectedIndex === index}
                hashtag={option.search}
                onClick={() => updateSearch(option)}
              />
            )
          }
          if (option.type === 'relay') {
            return (
              <RelayItem
                key={index}
                selected={selectedIndex === index}
                url={option.search}
                onClick={() => updateSearch(option)}
              />
            )
          }
          if (option.type === 'profiles') {
            return (
              <Item
                key={index}
                selected={selectedIndex === index}
                onClick={() => updateSearch(option)}
              >
                {t('Show more people', { defaultValue: 'Show more people' })}
              </Item>
            )
          }
          return null
        })}
        {isFetchingProfiles && profiles.length < 5 && (
          <div>
            <UserItemSkeleton hideFollowButton />
          </div>
        )}
      </>
    )
  }, [selectableOptions, selectedIndex, isFetchingProfiles, profiles])

  useEffect(() => {
    setDisplayList(searching && !!input)
  }, [searching, input])

  useModalRegistration(id, Boolean(displayList && list), () => {
    setDisplayList(false)
  })

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.stopPropagation()
        if (selectableOptions.length <= 0) {
          return
        }
        updateSearch(selectableOptions[selectedIndex >= 0 ? selectedIndex : 0])
        return
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault()
        if (selectableOptions.length <= 0) {
          return
        }
        setSelectedIndex((prev) => (prev + 1) % selectableOptions.length)
        return
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault()
        if (selectableOptions.length <= 0) {
          return
        }
        setSelectedIndex((prev) => (prev - 1 + selectableOptions.length) % selectableOptions.length)
        return
      }

      if (e.key === 'Escape') {
        blur()
        return
      }
    },
    [input, onSearch, push, selectableOptions, selectedIndex]
  )

  return (
    <div className={className}>
      <SearchInput
        className="q-search-page"
        ref={searchInputRef}
        placeholder={t('People or keywords', { defaultValue: 'People or keywords' })}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => setSearching(true)}
        onBlur={() => setSearching(false)}
      />
      {displayList && list && (
        <div className="q-found" onMouseDown={(e) => e.preventDefault()}>
          {list}
        </div>
      )}
    </div>
  )
})
SearchBar.displayName = 'SearchBar'
export default SearchBar

export type TSearchBarRef = {
  focus: () => void
  blur: () => void
}

function NormalItem({ search, ...props }: { search: string } & TItemProps) {
  const { t } = useTranslation()
  return (
    <Item {...props}>
      {t('Notes that say', { defaultValue: 'Notes that say' })} <b>{search}</b>
    </Item>
  )
}

function HashtagItem({ hashtag, ...props }: { hashtag: string } & TItemProps) {
  const { t } = useTranslation()
  return (
    <Item {...props}>
      {t('Everything tagged', { defaultValue: 'Everything tagged' })} <b>#{hashtag}</b>
    </Item>
  )
}

function NoteItem({ id, ...props }: { id: string } & TItemProps) {
  const { t } = useTranslation()
  return (
    <Item {...props}>
      {t('Open the note', { defaultValue: 'Open the note' })} <b>{id.slice(0, 18)}…</b>
    </Item>
  )
}

function ProfileItem({ userId, ...props }: { userId: string } & TItemProps) {
  return (
    <Item {...props}>
      <UserItem pubkey={userId} hideFollowButton className="pointer-events-none w-full" />
    </Item>
  )
}

function RelayItem({ url, ...props }: { url: string } & TItemProps) {
  const { t } = useTranslation()
  return (
    <Item {...props}>
      {t('The relay', { defaultValue: 'The relay' })} <b>{url}</b>
    </Item>
  )
}

type TItemProps = { onClick?: () => void; selected?: boolean }

function Item({ children, selected, onClick }: TItemProps & { children: ReactNode }) {
  return (
    <button type="button" data-on={!!selected} onClick={onClick}>
      {children}
    </button>
  )
}
