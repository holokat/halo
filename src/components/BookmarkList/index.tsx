import { useFetchEvent } from '@/hooks'
import { generateBech32IdFromATag, generateBech32IdFromETag } from '@/lib/tag'
import { useNostr } from '@/providers/NostrProvider'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import NoteCard, { NoteCardLoadingSkeleton } from '../NoteCard'
import localStorageService from '@/services/local-storage.service'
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

const SHOW_COUNT = 10

export default function BookmarkList() {
  const { t } = useTranslation()
  const { bookmarkListEvent } = useNostr()
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [tagToDelete, setTagToDelete] = useState<string | null>(null)
  const allTags = useMemo(() => localStorageService.getAllBookmarkTags(), [refreshKey])

  const eventIds = useMemo(() => {
    if (!bookmarkListEvent) return []

    return (
      bookmarkListEvent.tags
        .map((tag) =>
          tag[0] === 'e'
            ? generateBech32IdFromETag(tag)
            : tag[0] === 'a'
              ? generateBech32IdFromATag(tag)
              : null
        )
        .filter(Boolean) as (`nevent1${string}` | `naddr1${string}`)[]
    ).reverse()
  }, [bookmarkListEvent])

  const filteredEventIds = useMemo(() => {
    if (!selectedTag) return eventIds

    return eventIds.filter((eventId) => {
      // Extract the actual event ID from the bech32 string
      const tags = localStorageService.getBookmarkTags(eventId)
      return tags.includes(selectedTag)
    })
  }, [eventIds, selectedTag, refreshKey])

  const [showCount, setShowCount] = useState(SHOW_COUNT)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const handleTagsChange = () => {
    setRefreshKey((prev) => prev + 1)
  }

  const confirmDeleteTag = () => {
    if (tagToDelete) {
      localStorageService.deleteBookmarkTag(tagToDelete)
      if (selectedTag === tagToDelete) {
        setSelectedTag(null)
      }
      setTagToDelete(null)
      handleTagsChange()
    }
  }

  useEffect(() => {
    const options = {
      root: null,
      rootMargin: '1000px 0px',
      threshold: 0.1
    }

    const loadMore = () => {
      if (showCount < filteredEventIds.length) {
        setShowCount((prev) => prev + SHOW_COUNT)
      }
    }

    const observerInstance = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        loadMore()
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
  }, [showCount, filteredEventIds])

  if (eventIds.length === 0) {
    return (
      <div className="q-end">
        {t('Notes you save will wait for you here.', {
          defaultValue: 'Notes you save will wait for you here.'
        })}
      </div>
    )
  }

  const tagToDeleteCount = tagToDelete
    ? eventIds.filter((eventId) =>
        localStorageService.getBookmarkTags(eventId).includes(tagToDelete)
      ).length
    : 0

  return (
    <div>
      {/* Delete Tag Confirmation Dialog */}
      <AlertDialog open={!!tagToDelete} onOpenChange={(open) => !open && setTagToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Delete Tag?')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t(
                'This will remove the tag "{{tag}}" from {{count}} bookmark(s). This action cannot be undone.',
                {
                  tag: tagToDelete,
                  count: tagToDeleteCount
                }
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteTag}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {t('Delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Tag Filter Section */}
      {allTags.length > 0 && (
        <div className="q-pagehead q-row mt-0" role="group" aria-label={t('Filter by tag')}>
          <button
            type="button"
            className="q-w"
            data-on={selectedTag === null}
            onClick={() => setSelectedTag(null)}
          >
            {t('All')}
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              className="q-w"
              data-on={selectedTag === tag}
              onClick={() => setSelectedTag(tag)}
            >
              {tag}
            </button>
          ))}
          {selectedTag && (
            <button
              type="button"
              className="q-w"
              title={t('Delete tag from all bookmarks')}
              onClick={() => setTagToDelete(selectedTag)}
            >
              {t('Delete this tag', { defaultValue: 'Delete this tag' })}
            </button>
          )}
        </div>
      )}

      {/* Bookmarks List */}
      {filteredEventIds.slice(0, showCount).map((eventId) => (
        <BookmarkedNote key={eventId} eventId={eventId} onTagsChange={handleTagsChange} />
      ))}

      {showCount < filteredEventIds.length ? (
        <div ref={bottomRef}>
          <NoteCardLoadingSkeleton />
        </div>
      ) : filteredEventIds.length > 0 ? (
        <div className="q-end">
          {t('That’s everything.', { defaultValue: 'That’s everything.' })}
        </div>
      ) : (
        <div className="q-end">{t('No bookmarks with this tag')}</div>
      )}
    </div>
  )
}

function BookmarkedNote({ eventId, onTagsChange }: { eventId: string; onTagsChange: () => void }) {
  const { event, isFetching } = useFetchEvent(eventId)

  if (isFetching) {
    return <NoteCardLoadingSkeleton />
  }

  if (!event) {
    return null
  }

  return (
    <NoteCard event={event} className="w-full" onTagsChange={onTagsChange} bookmarkId={eventId} />
  )
}
