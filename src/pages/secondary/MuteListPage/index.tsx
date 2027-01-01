import MuteButton from '@/components/MuteButton'
import SearchInput from '@/components/SearchInput'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import { useFetchProfile } from '@/hooks'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import { useMuteList } from '@/providers/MuteListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { forwardRef, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import NotFoundPage from '../NotFoundPage'

const MuteListPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()
  const { profile, pubkey } = useNostr()
  const { getMutePubkeys } = useMuteList()
  const mutePubkeys = useMemo(() => getMutePubkeys(), [pubkey])
  const [visibleMutePubkeys, setVisibleMutePubkeys] = useState<string[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setVisibleMutePubkeys(mutePubkeys.slice(0, 10))
  }, [mutePubkeys])

  useEffect(() => {
    const options = {
      root: null,
      rootMargin: '1000px 0px',
      threshold: 1
    }

    const observerInstance = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && mutePubkeys.length > visibleMutePubkeys.length) {
        setVisibleMutePubkeys((prev) => [
          ...prev,
          ...mutePubkeys.slice(prev.length, prev.length + 10)
        ])
      }
    }, options)

    const currentBottomRef = bottomRef.current
    if (currentBottomRef) {
      observerInstance.observe(currentBottomRef)
    }

    return () => {
      if (observerInstance && currentBottomRef) {
        observerInstance.unobserve(currentBottomRef)
      }
    }
  }, [visibleMutePubkeys, mutePubkeys])

  if (!profile) {
    return <NotFoundPage />
  }

  return (
    <SecondaryPageLayout
      ref={ref}
      index={index}
      title={t('People you muted', { defaultValue: 'People you muted' })}
    >
      <div className="q-col">
        <p className="mb-5 text-muted-foreground">
          {t(
            'Mutes created in Halo are private and encrypted. Public mutes from other clients are also respected.'
          )}
        </p>
        <SearchInput
          placeholder={t('Search muted people', { defaultValue: 'Search muted people' })}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <div className="mt-4">
          {visibleMutePubkeys.map((pubkey, index) => (
            <FilteredUserItem
              key={`${index}-${pubkey}`}
              pubkey={pubkey}
              searchQuery={searchQuery}
            />
          ))}
          {mutePubkeys.length > visibleMutePubkeys.length && <div ref={bottomRef} />}
        </div>
      </div>
    </SecondaryPageLayout>
  )
})
MuteListPage.displayName = 'MuteListPage'
export default MuteListPage

// Wrapper component that handles filtering logic
function FilteredUserItem({ pubkey, searchQuery }: { pubkey: string; searchQuery?: string }) {
  const { profile } = useFetchProfile(pubkey)
  const { getMuteNote } = useMuteList()
  const existingNote = getMuteNote(pubkey)

  // Only filter if there's a search query
  const shouldShow = useMemo(() => {
    if (!searchQuery || searchQuery.trim() === '') {
      return true
    }

    if (!profile) {
      return false // Don't show until profile loads when searching
    }

    const query = searchQuery.toLowerCase()
    const username = profile.username?.toLowerCase() || ''
    const originalUsername = profile.original_username?.toLowerCase() || ''
    const about = profile.about?.toLowerCase() || ''
    const note = existingNote?.toLowerCase() || ''

    return (
      username.includes(query) ||
      originalUsername.includes(query) ||
      about.includes(query) ||
      note.includes(query) ||
      pubkey.toLowerCase().includes(query)
    )
  }, [profile, searchQuery, pubkey, existingNote])

  if (!shouldShow) {
    return null
  }

  return <UserItem pubkey={pubkey} />
}

function UserItem({ pubkey }: { pubkey: string }) {
  const { t } = useTranslation()
  const { getMuteNote, setMuteNote } = useMuteList()
  const { profile } = useFetchProfile(pubkey)
  const [showNoteInput, setShowNoteInput] = useState(false)
  const [noteText, setNoteText] = useState('')
  const existingNote = getMuteNote(pubkey)

  useEffect(() => {
    setNoteText(existingNote || '')
  }, [existingNote])

  const handleSaveNote = () => {
    setMuteNote(pubkey, noteText.trim())
    setShowNoteInput(false)
  }

  return (
    <div className="q-item items-start">
      <UserAvatar userId={pubkey} className="q-face size-11 shrink-0" />
      <div className="min-w-0 flex-1">
        <Username
          userId={pubkey}
          className="w-fit max-w-full truncate font-medium text-foreground"
          skeletonClassName="h-4"
        />
        <div className="truncate text-muted-foreground">{existingNote || profile?.about}</div>
        {showNoteInput && (
          <form
            className="mt-3 space-y-3"
            onSubmit={(e) => {
              e.preventDefault()
              handleSaveNote()
            }}
          >
            <Textarea
              autoFocus
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              aria-label={t('Why you muted them', { defaultValue: 'Why you muted them' })}
              placeholder={t('Why you muted them', { defaultValue: 'Why you muted them' })}
              className="min-h-[72px] resize-none"
            />
            <div className="q-row mt-0">
              <Button size="sm" type="submit">
                {t('Save')}
              </Button>
              <button
                type="button"
                className="q-w"
                onClick={() => {
                  setNoteText(existingNote || '')
                  setShowNoteInput(false)
                }}
              >
                {t('Cancel')}
              </button>
            </div>
          </form>
        )}
      </div>
      <button
        type="button"
        className="q-w shrink-0"
        aria-expanded={showNoteInput}
        onClick={() => setShowNoteInput(!showNoteInput)}
      >
        {existingNote
          ? t('Edit note', { defaultValue: 'Edit note' })
          : t('Add note', { defaultValue: 'Add note' })}
      </button>
      <MuteButton pubkey={pubkey} />
    </div>
  )
}
