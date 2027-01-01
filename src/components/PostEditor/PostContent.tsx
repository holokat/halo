import { SimpleUserAvatar } from '@/components/UserAvatar'
import WriteStage, { getNoteLevel, WriteHalo } from '@/components/WriteStage'
import { Button } from '@/components/ui/button'
import WriteTools from '@/components/WriteTools'
import VoiceLine from '@/components/WriteTools/VoiceLine'
import { useAttachments } from '@/hooks/useAttachments'
import { useFileDrop } from '@/hooks/useFileDrop'
import { useVoiceTyping } from '@/hooks/useVoiceTyping'
import { deleteDraftEventCache } from '@/lib/draft-event'
import { celebratePost } from '@/lib/joy'
import { minePow } from '@/lib/event'
import {
  createDefaultPollCreateData,
  getDefaultPollEndsAt,
  normalizePollCreateData
} from '@/lib/poll'
import { cn } from '@/lib/utils'
import { useNostr } from '@/providers/NostrProvider'
import { useReplyActions } from '@/providers/ReplyProvider'
import { useNoteExpiration } from '@/providers/NoteExpirationProvider'
import client from '@/services/client.service'
import storage from '@/services/local-storage.service'
import postEditorCache, { ImageAttachment } from '@/services/post-editor-cache.service'
import scheduledPostsService, { type TScheduledPost } from '@/services/scheduled-posts.service'
import { TLocalPostDraft, TPollCreateData } from '@/types'
import { IconChart3 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconChart3'
import { IconEyeOpen as IconEyeOpenFilled } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconEyeOpen'
import { IconEyeOpen } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconEyeOpen'
import type { JSONContent } from '@tiptap/react'
import { Event, kinds, nip19 } from 'nostr-tools'
import {
  type MouseEvent,
  Dispatch,
  SetStateAction,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import DraftsButton from './DraftsButton'
import Mentions from './Mentions'
import PostRelaySelector from './PostRelaySelector'
import PostSchedulePopover from './PostSchedulePopover'
import PollEditor from './PollEditor'
import PostOptions from './PostOptions'
import PostTextarea, { TPostTextareaHandle } from './PostTextarea'
import { hasPrivateKeyInDraft, extractPrivateKeyCandidates } from './post-content/private-key'
import {
  appendExpirationTag,
  appendImageMetadataTags,
  buildScheduledPostDraft,
  createComposerDraftEvent
} from './post-content/submission'
import {
  ParentEventPreview,
  PollEditorDrawer,
  PrivateKeyWarningBanner,
  ScheduledBanner,
  UploadProgressList
} from './post-content/shared'

export default function PostContent({
  defaultContent = '',
  initialMentionIds = [],
  parentEvent,
  quotedEvent,
  close,
  openFrom,
  scheduledPost,
  onPutAway,
  isMobileComposer,
  isProtectedEvent,
  additionalRelayUrls,
  setIsProtectedEvent,
  setAdditionalRelayUrls
}: {
  defaultContent?: string
  initialMentionIds?: string[]
  parentEvent?: Event
  quotedEvent?: Event
  close: (options?: { saveLocalDraft?: boolean }) => void
  openFrom?: string[]
  /** The waiting note that is being changed here. */
  scheduledPost?: TScheduledPost
  /** Keeps what is being written as a draft, and says whether there was anything to keep. */
  onPutAway: () => boolean
  isMobileComposer: boolean
  isProtectedEvent: boolean
  additionalRelayUrls: string[]
  setIsProtectedEvent?: Dispatch<SetStateAction<boolean>>
  setAdditionalRelayUrls?: Dispatch<SetStateAction<string[]>>
}) {
  const { t } = useTranslation()
  const { account, pubkey, publish, checkLogin, signEvent } = useNostr()
  const { addReplies, removeReplies } = useReplyActions()
  const { defaultExpiration, getExpirationTimestamp } = useNoteExpiration()
  const [text, setText] = useState('')
  const textareaRef = useRef<TPostTextareaHandle>(null)
  const scheduledId = scheduledPost?.id
  const cacheKey = useMemo(
    () => ({ defaultContent, parentEvent, scheduledId }),
    [defaultContent, parentEvent, scheduledId]
  )
  const [isPreviewing, setIsPreviewing] = useState(false)
  const [posting, setPosting] = useState(false)
  const pageRef = useRef<HTMLDivElement>(null)
  const [images, setImages] = useState<ImageAttachment[]>([])
  const { uploads, addFiles } = useAttachments((attachment) =>
    setImages((current) => [...current, attachment])
  )
  const isDraggingFiles = useFileDrop(addFiles)
  const voice = useVoiceTyping({
    onWords: (spoken) => textareaRef.current?.typeSpokenWords(spoken),
    onOpenWords: (spoken) => textareaRef.current?.showOpenWords(spoken)
  })
  const [postAfterVoice, setPostAfterVoice] = useState(false)
  const [addClientTag, setAddClientTag] = useState(false)
  const [mentions, setMentions] = useState<string[]>([])
  const [isNsfw, setIsNsfw] = useState(false)
  const [isPoll, setIsPoll] = useState(false)
  const [pollEditorOpen, setPollEditorOpen] = useState(false)
  const [pollCreateData, setPollCreateData] = useState<TPollCreateData>(createDefaultPollCreateData)
  const [scheduledFor, setScheduledFor] = useState<number | null>(null)
  const [minPow, setMinPow] = useState(0)
  const [localDrafts, setLocalDrafts] = useState<TLocalPostDraft[]>([])
  const [activeLocalDraftId, setActiveLocalDraftId] = useState<string | null>(null)
  const isFirstRender = useRef(true)
  const hasAppliedInitialMentions = useRef(false)
  const draftOwnerPubkey = account?.pubkey ?? pubkey ?? null
  const requiredMentionPubkeys = useMemo(
    () =>
      Array.from(
        new Set(
          initialMentionIds
            .map((id) => {
              if (/^[0-9a-f]{64}$/i.test(id)) {
                return id.toLowerCase()
              }

              try {
                const decoded = nip19.decode(id)
                if (decoded.type === 'npub') {
                  return decoded.data
                }
                if (decoded.type === 'nprofile') {
                  return decoded.data.pubkey
                }
              } catch (error) {
                console.warn('Failed to decode initial mention target:', id, error)
              }

              return null
            })
            .filter((pubkey): pubkey is string => Boolean(pubkey))
        )
      ),
    [initialMentionIds]
  )
  const privateKeyScanText = useMemo(() => {
    const imageAltText = images.map((image) => image.alt?.trim() ?? '').filter(Boolean)
    const pollOptionLabels = isPoll
      ? pollCreateData.options.map((option) => option.label.trim()).filter(Boolean)
      : []
    return [text, ...imageAltText, ...pollOptionLabels].join('\n')
  }, [images, isPoll, pollCreateData.options, text])
  const detectedPrivateKeys = useMemo(
    () => extractPrivateKeyCandidates(privateKeyScanText),
    [privateKeyScanText]
  )
  const hasDetectedPrivateKey = detectedPrivateKeys.length > 0

  const canPost = useMemo(() => {
    const hasPostContent = text.trim().length > 0 || images.length > 0

    return (
      !!pubkey &&
      hasPostContent &&
      !hasDetectedPrivateKey &&
      !posting &&
      !uploads.length &&
      (!isPoll || pollCreateData.options.filter((option) => !!option.label.trim()).length >= 2) &&
      (!isProtectedEvent || additionalRelayUrls.length > 0)
    )
  }, [
    pubkey,
    text,
    images.length,
    hasDetectedPrivateKey,
    posting,
    uploads.length,
    isPoll,
    pollCreateData,
    isProtectedEvent,
    additionalRelayUrls
  ])

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      const cachedSettings = postEditorCache.getPostSettingsCache(cacheKey)
      if (cachedSettings) {
        setIsNsfw(cachedSettings.isNsfw ?? false)
        setIsPoll(cachedSettings.isPoll ?? false)
        setPollCreateData(normalizePollCreateData(cachedSettings.pollCreateData))
        setAddClientTag(cachedSettings.addClientTag ?? false)
        setImages(cachedSettings.images ?? [])
        setScheduledFor(cachedSettings.scheduledFor ?? null)
        setMinPow(cachedSettings.minPow ?? 0)
        setActiveLocalDraftId(cachedSettings.activeLocalDraftId ?? null)
      }
      return
    }
    postEditorCache.setPostSettingsCache(cacheKey, {
      isNsfw,
      isPoll,
      pollCreateData,
      addClientTag,
      images,
      scheduledFor,
      minPow,
      activeLocalDraftId
    })
  }, [
    cacheKey,
    isNsfw,
    isPoll,
    pollCreateData,
    addClientTag,
    images,
    scheduledFor,
    minPow,
    activeLocalDraftId
  ])

  const refreshLocalDrafts = useCallback(() => {
    if (!draftOwnerPubkey || parentEvent || scheduledId) {
      setLocalDrafts([])
      return
    }

    setLocalDrafts(storage.getLocalPostDrafts(draftOwnerPubkey))
  }, [draftOwnerPubkey, parentEvent, scheduledId])

  useEffect(() => {
    refreshLocalDrafts()
  }, [refreshLocalDrafts])

  useEffect(() => {
    if (activeLocalDraftId && !localDrafts.some((draft) => draft.id === activeLocalDraftId)) {
      setActiveLocalDraftId(null)
    }
  }, [activeLocalDraftId, localDrafts])

  const clearUsedLocalDraft = useCallback(() => {
    if (!draftOwnerPubkey || !activeLocalDraftId) {
      return
    }

    storage.removeLocalPostDraft(activeLocalDraftId, draftOwnerPubkey)
    setActiveLocalDraftId(null)
    refreshLocalDrafts()
  }, [activeLocalDraftId, draftOwnerPubkey, refreshLocalDrafts])

  const handleSelectLocalDraft = (draft: TLocalPostDraft) => {
    // What is in the window now is kept too, so choosing a draft never loses anything.
    onPutAway()
    textareaRef.current?.replaceContent(draft.content as JSONContent | string)
    setImages(draft.images)
    setIsNsfw(draft.isNsfw)
    setIsPoll(draft.isPoll)
    setPollCreateData(normalizePollCreateData(draft.pollCreateData))
    setAddClientTag(draft.addClientTag)
    setScheduledFor(draft.scheduledFor)
    setMinPow(draft.minPow)
    setActiveLocalDraftId(draft.id)
    setIsPreviewing(false)
    refreshLocalDrafts()
  }

  const handleDeleteLocalDraft = useCallback(
    (draftId: string) => {
      if (!draftOwnerPubkey) {
        return
      }

      storage.removeLocalPostDraft(draftId, draftOwnerPubkey)
      if (activeLocalDraftId === draftId) {
        setActiveLocalDraftId(null)
      }
      refreshLocalDrafts()
    },
    [activeLocalDraftId, draftOwnerPubkey, refreshLocalDrafts]
  )

  useEffect(() => {
    if (hasAppliedInitialMentions.current || !initialMentionIds.length || !textareaRef.current) {
      return
    }

    // Only seed the mention into a fresh draft. Cached drafts keep their existing content.
    if (text !== defaultContent.trim()) {
      return
    }

    initialMentionIds.forEach((userId) => {
      textareaRef.current?.insertMention(userId, 'start')
    })
    hasAppliedInitialMentions.current = true
  }, [defaultContent, initialMentionIds, text])

  /** The halo leaves the window, from wherever it has got to, for the logo. */
  const celebrate = (to?: 'scheduled') => {
    const from = Array.from(
      pageRef.current?.querySelectorAll('.w-ring:last-child circle, .w-halo, .w-post') ?? []
    ).find((element) => element.getBoundingClientRect().width > 0)
    const box = from?.getBoundingClientRect()
    void celebratePost(box && { x: box.left + box.width / 2, y: box.top + box.height / 2 }, to)
  }

  const post = async (e?: React.MouseEvent) => {
    e?.stopPropagation()
    checkLogin(async () => {
      const submissionStartedAt = getNowMs()
      if (hasDetectedPrivateKey) {
        toast.error(
          t(
            'Posting blocked: this note includes an nsec private key. Remove it to protect your account.'
          ),
          { duration: 6000 }
        )
        return
      }

      if (!canPost) return

      setPosting(true)
      try {
        const draftEvent = await createComposerDraftEvent({
          addClientTag,
          images,
          isNsfw,
          isPoll,
          isProtectedEvent,
          mentions,
          parentEvent,
          pollCreateData,
          pubkey: pubkey!,
          requiredMentionPubkeys,
          text
        })

        console.debug('[PostPublish]', 'composer draft prepared', {
          imageCount: images.length,
          isReply: Boolean(parentEvent),
          minPow,
          pollOptionCount: isPoll ? pollCreateData.options.length : 0,
          prepareDurationMs: roundDurationMs(submissionStartedAt),
          textLength: text.length
        })

        appendImageMetadataTags(draftEvent, images)
        appendExpirationTag(draftEvent, getExpirationTimestamp(defaultExpiration))

        if (hasPrivateKeyInDraft(draftEvent.content, draftEvent.tags)) {
          toast.error(
            t(
              'Posting blocked: this note includes an nsec private key. Remove it to protect your account.'
            ),
            { duration: 6000 }
          )
          return
        }

        const publishOptions = {
          specifiedRelayUrls: isProtectedEvent ? additionalRelayUrls : undefined,
          additionalRelayUrls: isPoll ? pollCreateData.relays : additionalRelayUrls,
          minPow,
          minSuccessCount: 1
        }

        if (parentEvent) {
          const optimisticReply =
            minPow > 0
              ? await signEvent(await minePow({ ...draftEvent, pubkey: pubkey! }, minPow))
              : await signEvent(draftEvent)

          client.addEventToCache(optimisticReply)
          addReplies([optimisticReply])

          console.debug('[PostPublish]', 'composer handing off reply to background publish', {
            eventId: optimisticReply.id,
            signAndPrepareDurationMs: roundDurationMs(submissionStartedAt)
          })

          celebrate()
          close({ saveLocalDraft: false })

          void (async () => {
            try {
              const relays = await client.determineTargetRelays(optimisticReply, publishOptions)
              await client.publishEvent(relays, optimisticReply, {
                minSuccessCount: publishOptions.minSuccessCount
              })
              postEditorCache.clearPostCache(cacheKey)
              deleteDraftEventCache(draftEvent)
              if (scheduledId) scheduledPostsService.removeScheduledPost(scheduledId)
              toast.success(t('Post successful'), { duration: 2000 })
            } catch (error) {
              removeReplies([optimisticReply.id])
              const errors = error instanceof AggregateError ? error.errors : [error]
              errors.forEach((err) => {
                toast.error(
                  `${t('Failed to post')}: ${err instanceof Error ? err.message : String(err)}`,
                  { duration: 10_000 }
                )
                console.error(err)
              })
            }
          })()

          return
        }

        const newEvent = await publish(draftEvent, publishOptions)
        clearUsedLocalDraft()
        postEditorCache.clearPostCache(cacheKey)
        deleteDraftEventCache(draftEvent)
        if (scheduledId) scheduledPostsService.removeScheduledPost(scheduledId)
        addReplies([newEvent])
        celebrate()
        close({ saveLocalDraft: false })
        toast.success(t('Post successful'), { duration: 2000 })
        return
      } catch (error) {
        const errors = error instanceof AggregateError ? error.errors : [error]
        errors.forEach((err) => {
          toast.error(
            `${t('Failed to post')}: ${err instanceof Error ? err.message : String(err)}`,
            { duration: 10_000 }
          )
          console.error(err)
        })
        return
      } finally {
        setPosting(false)
      }
    })
  }

  const formatScheduledDateTime = useCallback((timestamp: number) => {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short'
    }).format(timestamp * 1000)
  }, [])

  const schedulePost = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation()

      checkLogin(() => {
        if (hasDetectedPrivateKey) {
          toast.error(
            t(
              'Scheduling blocked: this note includes an nsec private key. Remove it to protect your account.'
            ),
            { duration: 6000 }
          )
          return
        }

        if (!canPost || !account || !scheduledFor) return

        const now = Math.floor(Date.now() / 1000)
        if (scheduledFor <= now) {
          toast.error(t('Choose a time in the future'))
          return
        }

        const payload = {
          ...buildScheduledPostDraft({
            addClientTag,
            additionalRelayUrls,
            defaultExpiration,
            images,
            isNsfw,
            isPoll,
            isProtectedEvent,
            mentions,
            minPow,
            parentEvent,
            pollCreateData,
            requiredMentionPubkeys,
            text
          }),
          content: postEditorCache.getPostContentCache(cacheKey) as JSONContent
        }
        // A note that was deleted in the meantime is simply scheduled again.
        const isChanged =
          !!scheduledId &&
          scheduledPostsService.updateScheduledPost(scheduledId, { payload, scheduledFor })
        if (!isChanged) {
          scheduledPostsService.addScheduledPost(
            account.pubkey,
            account.signerType,
            payload,
            scheduledFor
          )
        }

        clearUsedLocalDraft()
        postEditorCache.clearPostCache(cacheKey)
        celebrate('scheduled')
        close({ saveLocalDraft: false })
        toast.success(
          t('Scheduled for {{time}}', {
            time: formatScheduledDateTime(scheduledFor)
          }),
          {
            description: t('It goes out from this browser, so keep Halo open or come back to it.', {
              defaultValue: 'It goes out from this browser, so keep Halo open or come back to it.'
            }),
            duration: 4000
          }
        )
      })
    },
    [
      canPost,
      account,
      scheduledFor,
      hasDetectedPrivateKey,
      mentions,
      requiredMentionPubkeys,
      text,
      images,
      parentEvent,
      isProtectedEvent,
      additionalRelayUrls,
      isPoll,
      pollCreateData,
      addClientTag,
      isNsfw,
      defaultExpiration,
      minPow,
      cacheKey,
      scheduledId,
      close,
      clearUsedLocalDraft,
      formatScheduledDateTime,
      checkLogin,
      t
    ]
  )

  const hasValidSchedule = !scheduledFor || scheduledFor > Math.floor(Date.now() / 1000)
  // While someone is speaking, the last words may not be in the note yet.
  const canSubmit = (canPost && hasValidSchedule) || (voice.phase === 'listening' && !posting)
  const primaryActionLabel = scheduledFor
    ? scheduledId
      ? t('Save')
      : parentEvent
        ? t('Schedule Reply')
        : t('Schedule')
    : parentEvent
      ? t('Reply')
      : t('Post')
  const primaryActionBusyLabel = parentEvent ? t('Replying...') : t('Posting...')
  const handlePrimaryAction = useCallback(
    (e?: React.MouseEvent) => {
      if (hasDetectedPrivateKey) {
        toast.error(
          t(
            'Posting blocked: this note includes an nsec private key. Remove it to protect your account.'
          ),
          { duration: 6000 }
        )
        return
      }

      if (voice.isActive) {
        setPostAfterVoice(true)
        voice.stop()
        return
      }

      if (scheduledFor) {
        schedulePost(e)
        return
      }

      void post(e)
    },
    [scheduledFor, schedulePost, hasDetectedPrivateKey, post, t, voice]
  )

  // Posting while speaking waits for the last words.
  useEffect(() => {
    if (!postAfterVoice || voice.isActive) return
    setPostAfterVoice(false)
    if (canPost) handlePrimaryAction()
  }, [postAfterVoice, voice.isActive, canPost, handlePrimaryAction])

  useEffect(() => {
    if (!isPoll) {
      setPollEditorOpen(false)
    }
  }, [isPoll])

  const handlePollToggle = () => {
    if (parentEvent) return

    const isPristinePollDraft =
      !pollCreateData.isMultipleChoice &&
      pollCreateData.relays.length === 0 &&
      pollCreateData.options.every((option) => !option.label.trim() && !option.image)

    if (!isPoll && isPristinePollDraft && typeof pollCreateData.endsAt !== 'number') {
      setPollCreateData((current) => ({ ...current, endsAt: getDefaultPollEndsAt() }))
    }

    if (isMobileComposer) {
      setIsPoll(true)
      setPollEditorOpen(true)
      return
    }

    setIsPoll((current) => !current)
  }

  const handleRemoveImage = useCallback((index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index))
  }, [])

  const hasRelaySelector = !!(setIsProtectedEvent && setAdditionalRelayUrls)
  const level = getNoteLevel(text.trim().length, images.length)
  // Large while it is a short thought of its own; reading size once it grows or has company.
  const size =
    parentEvent || quotedEvent || images.length > 0 || isPoll || text.length > 180
      ? undefined
      : text.length > 80
        ? 'medium'
        : 'large'
  const mobilePlaceholder = parentEvent
    ? t('Post your reply', { defaultValue: 'Post your reply' })
    : t("What's happening?", { defaultValue: "What's happening?" })

  const parentEventPreview = <ParentEventPreview parentEvent={parentEvent} />

  const composerTextarea = (
    <PostTextarea
      ref={textareaRef}
      text={text}
      setText={setText}
      defaultContent={defaultContent}
      parentEvent={parentEvent}
      quotedEvent={quotedEvent}
      onSubmit={() => handlePrimaryAction()}
      className={isMobileComposer ? 'min-h-[44dvh]' : isPoll ? 'min-h-20' : 'min-h-32'}
      placeholder={mobilePlaceholder}
      isMobileComposer={isMobileComposer}
      onFiles={addFiles}
      images={images}
      onRemoveImage={handleRemoveImage}
      isPreviewing={isPreviewing}
      onLeavePreview={() => setIsPreviewing(false)}
      scheduledId={scheduledId}
    />
  )

  const uploadProgressList = <UploadProgressList uploads={uploads} t={t} />

  const scheduledBanner = (
    <ScheduledBanner
      formatScheduledDateTime={formatScheduledDateTime}
      onClear={() => setScheduledFor(null)}
      scheduledFor={scheduledFor}
      t={t}
    />
  )
  const privateKeyWarningBanner = (
    <PrivateKeyWarningBanner hasDetectedPrivateKey={hasDetectedPrivateKey} t={t} />
  )

  const pollOptionsCount = pollCreateData.options.filter((option) => option.label.trim()).length
  const hasMinimumPollOptions = pollOptionsCount >= 2
  const pollBanner =
    isMobileComposer && isPoll && hasMinimumPollOptions ? (
      <div className="q-write-line">
        <div className="min-w-0 truncate">
          {t('Poll attached', { defaultValue: 'Poll attached' })},{' '}
          {t('{{count}} options', { count: pollOptionsCount })}
        </div>
        <button type="button" className="q-w" onClick={() => setPollEditorOpen(true)}>
          {t('Edit')}
        </button>
      </div>
    ) : null

  const pollLabel = t('Add a poll', { defaultValue: 'Add a poll' })
  const composerTools = (
    <WriteTools
      onFiles={addFiles}
      onGif={(attachment) => setImages((current) => [...current, attachment])}
      voice={voice}
      disabled={posting}
    >
      {!parentEvent && (
        <button
          type="button"
          className="q-tool"
          data-on={isPoll}
          title={pollLabel}
          aria-label={pollLabel}
          aria-pressed={isPoll}
          disabled={posting}
          onClick={handlePollToggle}
        >
          <IconChart3 />
        </button>
      )}
      <PostSchedulePopover
        scheduledFor={scheduledFor}
        onScheduledForChange={setScheduledFor}
        onLeave={close}
        disabled={posting}
      />
    </WriteTools>
  )
  // The whole page is paper: a press below the words writes on.
  const focusWords = (event: MouseEvent) => {
    if (event.target === event.currentTarget) textareaRef.current?.focus()
  }
  const previewLabel = t('See it as others will', { defaultValue: 'See it as others will' })
  const lookTools = (
    <div className="q-write-tools">
      {(text.trim() || images.length > 0) && (
        <button
          type="button"
          className="q-tool"
          data-on={isPreviewing}
          title={previewLabel}
          aria-label={previewLabel}
          aria-pressed={isPreviewing}
          // Keeps the press from leaving a ring around the eye.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setIsPreviewing(!isPreviewing)}
        >
          {isPreviewing ? <IconEyeOpenFilled /> : <IconEyeOpen />}
        </button>
      )}
      <DraftsButton
        drafts={localDrafts}
        activeDraftId={activeLocalDraftId}
        onSelect={handleSelectLocalDraft}
        onDelete={handleDeleteLocalDraft}
      />
    </div>
  )
  const voiceLine = <VoiceLine voice={voice} />
  const dropCover = isDraggingFiles && (
    <div className="q-drop" aria-hidden>
      {t('Drop to attach', { defaultValue: 'Drop to attach' })}
    </div>
  )

  if (isMobileComposer) {
    return (
      <>
        <div
          ref={pageRef}
          className="relative flex h-full flex-col overflow-x-hidden bg-background"
        >
          {dropCover}
          <div className="flex items-center justify-between px-5 pb-2 pt-[max(env(safe-area-inset-top),0.75rem)]">
            <Button
              variant="ghost"
              className="h-9 px-0 text-[length:var(--font-size,15px)] font-medium"
              onClick={(e) => {
                e.stopPropagation()
                close()
              }}
            >
              {t('Cancel')}
            </Button>
            <div className="flex items-center gap-1">
              {hasRelaySelector && (
                <span className="hidden">
                  <PostRelaySelector
                    parentEvent={parentEvent}
                    openFrom={openFrom}
                    mobileCompact
                    setIsProtectedEvent={setIsProtectedEvent!}
                    setAdditionalRelayUrls={setAdditionalRelayUrls!}
                  />
                </span>
              )}
              <button
                type="submit"
                disabled={!canSubmit}
                onClick={handlePrimaryAction}
                aria-busy={posting}
                aria-label={posting ? primaryActionBusyLabel : primaryActionLabel}
                className="w-post"
              >
                {posting ? primaryActionBusyLabel : primaryActionLabel}
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-x-hidden overflow-y-auto px-5 py-4">
            {parentEventPreview}
            <div className="flex items-start gap-3">
              <WriteHalo level={level}>
                {pubkey ? (
                  <SimpleUserAvatar userId={pubkey} className="size-full" />
                ) : (
                  <div className="size-full rounded-full bg-muted" />
                )}
              </WriteHalo>
              <div className="w-words min-w-0 flex-1" data-size={size} onClick={focusWords}>
                {composerTextarea}
              </div>
            </div>
            {pollBanner}
            {privateKeyWarningBanner}
            {uploadProgressList}
            {scheduledBanner}
          </div>

          <div className="shrink-0 bg-background px-5 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-2">
            {voiceLine}
            <div className="flex items-center justify-between">
              {composerTools}
              {lookTools}
              <div className="hidden">
                <Mentions
                  content={text}
                  parentEvent={parentEvent}
                  mentions={mentions}
                  setMentions={setMentions}
                />
              </div>
            </div>

            <div className="px-1 pt-3">
              <PostOptions
                posting={posting}
                show={false}
                addClientTag={addClientTag}
                setAddClientTag={setAddClientTag}
                isNsfw={isNsfw}
                setIsNsfw={setIsNsfw}
                minPow={minPow}
                setMinPow={setMinPow}
              />
            </div>
          </div>
        </div>
        <PollEditorDrawer
          onOpenChange={(nextOpen) => {
            setPollEditorOpen(nextOpen)
            if (!nextOpen) {
              const validOptionCount = pollCreateData.options.filter((option) =>
                option.label.trim()
              ).length
              if (validOptionCount < 2) {
                setIsPoll(false)
              }
            }
          }}
          pollCreateData={pollCreateData}
          pollEditorOpen={pollEditorOpen}
          setIsPoll={setIsPoll}
          setPollCreateData={setPollCreateData}
          t={t}
        />
      </>
    )
  }

  return (
    <div className="w-window relative" ref={pageRef}>
      {dropCover}
      <div className="w-page gap-2">
        {parentEventPreview}
        <div className="w-words" data-size={size} onClick={focusWords}>
          {composerTextarea}
        </div>
        {isPoll && (
          <PollEditor
            pollCreateData={pollCreateData}
            setPollCreateData={setPollCreateData}
            setIsPoll={setIsPoll}
          />
        )}
        {uploadProgressList}
        {scheduledBanner}
        {privateKeyWarningBanner}
        {voiceLine}

        <div className="q-write-line pt-2">
          {composerTools}
          <div className="flex items-center gap-2">
            <div className="hidden">
              <Mentions
                content={text}
                parentEvent={parentEvent}
                mentions={mentions}
                setMentions={setMentions}
              />
            </div>
            <div className="flex items-center gap-2">
              {lookTools}
              <button
                type="button"
                className="q-w mx-3"
                onClick={(e) => {
                  e.stopPropagation()
                  close()
                }}
              >
                {t('Cancel')}
              </button>
              <button
                type="submit"
                className="w-post"
                disabled={!canSubmit}
                onClick={handlePrimaryAction}
                aria-busy={posting}
                aria-label={posting ? primaryActionBusyLabel : primaryActionLabel}
              >
                {posting ? primaryActionBusyLabel : primaryActionLabel}
              </button>
            </div>
          </div>
        </div>
        <PostOptions
          posting={posting}
          show={false}
          addClientTag={addClientTag}
          setAddClientTag={setAddClientTag}
          isNsfw={isNsfw}
          setIsNsfw={setIsNsfw}
          minPow={minPow}
          setMinPow={setMinPow}
        />
      </div>
      <WriteStage
        pubkey={pubkey}
        level={level}
        beat={text.length}
        state={posting ? 'posting' : voice.phase === 'listening' ? 'listening' : 'writing'}
      />
    </div>
  )
}

function getNowMs() {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now()
  }

  return Date.now()
}

function roundDurationMs(startedAt: number) {
  return Math.round((getNowMs() - startedAt) * 10) / 10
}
