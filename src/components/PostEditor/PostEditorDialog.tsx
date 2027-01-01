import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { ScrollArea } from '@/components/ui/scroll-area'
import { normalizePollCreateData } from '@/lib/poll'
import { parseEditorJsonToText } from '@/lib/tiptap'
import { useNostr } from '@/providers/NostrProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import storage from '@/services/local-storage.service'
import postEditorCache from '@/services/post-editor-cache.service'
import postEditor from '@/services/post-editor.service'
import scheduledPostsService, { type TScheduledPost } from '@/services/scheduled-posts.service'
import { Event } from 'nostr-tools'
import { Dispatch, useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import PostContent from './PostContent'
import Title from './Title'

export default function PostEditor({
  defaultContent = '',
  initialMentionIds = [],
  parentEvent,
  quotedEvent,
  open,
  setOpen,
  openFrom,
  scheduledPost,
  onPosted
}: {
  defaultContent?: string
  initialMentionIds?: string[]
  parentEvent?: Event
  quotedEvent?: Event
  open: boolean
  setOpen: Dispatch<boolean>
  openFrom?: string[]
  /** A waiting note to change, laid out with openScheduledPost. */
  scheduledPost?: TScheduledPost
  onPosted?: () => void
}) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const { account, pubkey } = useNostr()
  const [isProtectedEvent, setIsProtectedEvent] = useState(false)
  const [additionalRelayUrls, setAdditionalRelayUrls] = useState<string[]>([])
  const draftOwnerPubkey = account?.pubkey ?? pubkey ?? null

  const scheduledId = scheduledPost?.id
  const cacheKey = useMemo(
    () => ({ defaultContent, parentEvent, scheduledId }),
    [defaultContent, parentEvent, scheduledId]
  )

  // Nothing is sent while it is being changed.
  useEffect(() => {
    if (open && scheduledId) return scheduledPostsService.holdScheduledPost(scheduledId)
  }, [open, scheduledId])

  /** Keeps what is being written as a draft. Returns whether there was anything to keep. */
  const putAway = useCallback(() => {
    const rawContent = postEditorCache.getPostContentCache(cacheKey)
    const settings = postEditorCache.getPostSettingsCache(cacheKey)
    const content = Array.isArray(rawContent)
      ? { type: 'doc', content: rawContent }
      : (rawContent ?? '')
    const previewText =
      typeof content === 'string' ? content.trim() : parseEditorJsonToText(content).trim()
    const defaultText = defaultContent.trim()
    const hasPollContent =
      !!settings?.isPoll &&
      normalizePollCreateData(settings.pollCreateData).options.some(
        (option) => option.label.trim() || option.image
      )
    const hasMeaningfulDraft =
      (previewText.length > 0 && previewText !== defaultText) ||
      (settings?.images?.length ?? 0) > 0 ||
      hasPollContent

    if (!hasMeaningfulDraft || !draftOwnerPubkey) return false

    storage.saveLocalPostDraft(
      {
        id: settings?.activeLocalDraftId ?? undefined,
        content,
        previewText,
        images: settings?.images ?? [],
        isNsfw: settings?.isNsfw ?? false,
        isPoll: settings?.isPoll ?? false,
        pollCreateData: normalizePollCreateData(settings?.pollCreateData),
        addClientTag: settings?.addClientTag ?? true,
        scheduledFor: settings?.scheduledFor ?? null,
        minPow: settings?.minPow ?? 0
      },
      draftOwnerPubkey
    )
    return true
  }, [cacheKey, defaultContent, draftOwnerPubkey])

  const handleClose = useCallback(
    ({ saveLocalDraft = true }: { saveLocalDraft?: boolean } = {}) => {
      if (!saveLocalDraft) onPosted?.()
      // A scheduled note that isn't saved stays as it was.
      if (scheduledId) postEditorCache.clearPostCache(cacheKey)
      if (!saveLocalDraft || parentEvent || scheduledId) {
        setOpen(false)
        return
      }

      const isKept = putAway()
      // Without an account there is nowhere to keep it, so it stays in the window for now.
      if (isKept || draftOwnerPubkey) postEditorCache.clearPostCache(cacheKey)
      if (isKept) toast.success(t('Saved to drafts', { defaultValue: 'Saved to drafts' }))
      setOpen(false)
    },
    [cacheKey, draftOwnerPubkey, onPosted, parentEvent, putAway, scheduledId, setOpen, t]
  )

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (nextOpen) {
        setOpen(true)
        return
      }

      handleClose()
    },
    [handleClose, setOpen]
  )

  const content = useMemo(() => {
    return (
      <PostContent
        defaultContent={defaultContent}
        initialMentionIds={initialMentionIds}
        parentEvent={parentEvent}
        quotedEvent={quotedEvent}
        close={handleClose}
        openFrom={openFrom}
        scheduledPost={scheduledPost}
        onPutAway={putAway}
        isMobileComposer={isSmallScreen}
        isProtectedEvent={isProtectedEvent}
        additionalRelayUrls={additionalRelayUrls}
        setIsProtectedEvent={setIsProtectedEvent}
        setAdditionalRelayUrls={setAdditionalRelayUrls}
      />
    )
  }, [
    defaultContent,
    initialMentionIds,
    parentEvent,
    quotedEvent,
    openFrom,
    isSmallScreen,
    handleClose,
    putAway,
    scheduledPost,
    isProtectedEvent,
    additionalRelayUrls
  ])

  if (isSmallScreen) {
    return (
      <Drawer
        open={open}
        onOpenChange={handleOpenChange}
        shouldScaleBackground={false}
        // Keep the composer header stable when the virtual keyboard opens.
        repositionInputs={false}
      >
        <DrawerContent
          className="q-write bg-background flex flex-col p-0"
          fullHeight
          onEscapeKeyDown={(e) => {
            if (postEditor.isSuggestionPopupOpen) {
              e.preventDefault()
              postEditor.closeSuggestionPopup()
            }
          }}
        >
          <DrawerTitle className="sr-only">Post editor</DrawerTitle>
          <DrawerDescription className="hidden" />
          {content}
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="q-write max-w-[940px] overflow-hidden p-0"
        withoutClose
        onEscapeKeyDown={(e) => {
          if (postEditor.isSuggestionPopupOpen) {
            e.preventDefault()
            postEditor.closeSuggestionPopup()
          }
        }}
      >
        <ScrollArea className="h-full max-h-screen">
          <DialogHeader className="sr-only">
            <DialogTitle>
              <Title
                parentEvent={parentEvent}
                openFrom={openFrom}
                setIsProtectedEvent={setIsProtectedEvent}
                setAdditionalRelayUrls={setAdditionalRelayUrls}
              />
            </DialogTitle>
            <DialogDescription className="hidden" />
          </DialogHeader>
          {content}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
