import { getReplaceableCoordinateFromEvent, isReplaceableEvent } from '@/lib/event'
import { useBookmarks } from '@/providers/BookmarksProvider'
import { useNostr } from '@/providers/NostrProvider'
import { IconBookmark as IconBookmarkFilled } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconBookmark'
import { IconBookmark } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBookmark'
import { Event } from 'nostr-tools'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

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

  if (!accountPubkey) return null

  const handleBookmark = async (e: React.MouseEvent) => {
    e.stopPropagation()
    checkLogin(async () => {
      if (isBookmarked) return

      setUpdating(true)
      try {
        await addBookmark(event)
      } catch (error) {
        toast.error(t('Bookmark failed') + ': ' + (error as Error).message)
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
        toast.error(t('Remove bookmark failed') + ': ' + (error as Error).message)
      } finally {
        setUpdating(false)
      }
    })
  }

  const label = isBookmarked
    ? t('Remove from Saved', { defaultValue: 'Remove from Saved' })
    : t('Save', { defaultValue: 'Save' })

  return (
    <button
      type="button"
      data-act="save"
      onClick={isBookmarked ? handleRemoveBookmark : handleBookmark}
      disabled={updating}
      data-quiet={!isBookmarked}
      title={label}
      aria-label={label}
      aria-pressed={!!isBookmarked}
    >
      {isBookmarked ? <IconBookmarkFilled /> : <IconBookmark />}
    </button>
  )
}
