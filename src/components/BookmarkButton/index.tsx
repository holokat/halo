import { complain } from '@/lib/ask'
import { getReplaceableCoordinateFromEvent, isReplaceableEvent } from '@/lib/event'
import { celebrateSave, pop } from '@/lib/joy'
import { useBookmarks } from '@/providers/BookmarksProvider'
import { useNostr } from '@/providers/NostrProvider'
import { IconBookmark as IconBookmarkFilled } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconBookmark'
import { IconBookmark } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBookmark'
import { Event } from 'nostr-tools'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function BookmarkButton({ event }: { event: Event }) {
  const { t } = useTranslation()
  const { pubkey: accountPubkey, bookmarkListEvent, checkLogin } = useNostr()
  const { addBookmark, removeBookmark } = useBookmarks()
  const [updating, setUpdating] = useState(false)
  const isBookmarked = useMemo(() => {
    const isReplaceable = isReplaceableEvent(event.kind)
    const eventKey = isReplaceable ? getReplaceableCoordinateFromEvent(event) : event.id

    return bookmarkListEvent?.tags.some((tag) =>
      isReplaceable ? tag[0] === 'a' && tag[1] === eventKey : tag[0] === 'e' && tag[1] === eventKey
    )
  }, [bookmarkListEvent, event])

  // While a change is on its way, show what was asked for.
  const isShownSaved = !!isBookmarked !== updating

  if (!accountPubkey) return null

  const handleBookmark = async (e: React.MouseEvent) => {
    e.stopPropagation()
    const button = e.currentTarget
    checkLogin(async () => {
      if (isBookmarked) return

      setUpdating(true)
      try {
        pop(button.querySelector('svg'))
        await addBookmark(event)
        void celebrateSave(button)
      } catch (error) {
        complain(t('Bookmark failed'), error)
      } finally {
        setUpdating(false)
      }
    })
  }

  const handleRemoveBookmark = async (e: React.MouseEvent) => {
    e.stopPropagation()
    checkLogin(async () => {
      if (!isBookmarked) return

      setUpdating(true)
      try {
        await removeBookmark(event)
      } catch (error) {
        complain(t('Remove bookmark failed'), error)
      } finally {
        setUpdating(false)
      }
    })
  }

  const label = isShownSaved
    ? t('Remove from Saved', { defaultValue: 'Remove from Saved' })
    : t('Save', { defaultValue: 'Save' })

  return (
    <button
      type="button"
      data-act="save"
      onClick={isBookmarked ? handleRemoveBookmark : handleBookmark}
      disabled={updating}
      data-quiet={!isShownSaved}
      title={label}
      aria-label={label}
      aria-pressed={isShownSaved}
    >
      {isShownSaved ? <IconBookmarkFilled /> : <IconBookmark />}
    </button>
  )
}
