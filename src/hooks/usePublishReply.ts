import { extractMentions } from '@/components/PostEditor/Mentions'
import { hasPrivateKeyInDraft } from '@/components/PostEditor/post-content/private-key'
import {
  appendExpirationTag,
  appendImageMetadataTags,
  createComposerDraftEvent
} from '@/components/PostEditor/post-content/submission'
import { deleteDraftEventCache } from '@/lib/draft-event'
import { isProtectedEvent } from '@/lib/event'
import { normalizePollCreateData } from '@/lib/poll'
import { useMuteList } from '@/providers/MuteListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useNoteExpiration } from '@/providers/NoteExpirationProvider'
import { useReplyActions } from '@/providers/ReplyProvider'
import type { ImageAttachment } from '@/services/post-editor-cache.service'
import client from '@/services/client.service'
import { Event } from 'nostr-tools'
import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

/**
 * Sends a plain reply. It appears at once. If no relay accepts it, it is taken back and `onFailed`
 * runs, so the words can be put back where they were written.
 */
export function usePublishReply(parentEvent: Event) {
  const { t } = useTranslation()
  const { pubkey, signEvent } = useNostr()
  const { addReplies, removeReplies } = useReplyActions()
  const { mutePubkeySet } = useMuteList()
  const { defaultExpiration, getExpirationTimestamp } = useNoteExpiration()

  return useCallback(
    async (text: string, images: ImageAttachment[] = [], onFailed?: () => void) => {
      if (!pubkey || (!text.trim() && !images.length)) return false

      try {
        // A protected note asks to stay on its own relays, and so does an answer to it.
        const isProtected = isProtectedEvent(parentEvent)
        const protectedRelays = isProtected ? client.getSeenEventRelayUrls(parentEvent.id) : []
        if (isProtected && !protectedRelays.length) {
          throw new Error(
            t('This note’s relays can’t be reached right now.', {
              defaultValue: 'This note’s relays can’t be reached right now.'
            })
          )
        }

        const { pubkeys, relatedPubkeys, parentEventPubkey } = await extractMentions(
          text,
          parentEvent
        )
        const mentions = Array.from(
          new Set([
            ...[...pubkeys, ...relatedPubkeys].filter((p) => p !== pubkey && !mutePubkeySet.has(p)),
            ...(parentEventPubkey && parentEventPubkey !== pubkey ? [parentEventPubkey] : [])
          ])
        )
        const draftEvent = await createComposerDraftEvent({
          addClientTag: false,
          images,
          isNsfw: false,
          isPoll: false,
          isProtectedEvent: isProtected,
          mentions,
          parentEvent,
          pollCreateData: normalizePollCreateData(),
          pubkey,
          requiredMentionPubkeys: [],
          text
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
          return false
        }

        const reply = await signEvent(draftEvent)
        client.addEventToCache(reply)
        addReplies([reply])

        void (async () => {
          try {
            const relays = await client.determineTargetRelays(reply, {
              specifiedRelayUrls: isProtected ? protectedRelays : undefined
            })
            await client.publishEvent(relays, reply, { minSuccessCount: 1 })
            deleteDraftEventCache(draftEvent)
          } catch (error) {
            removeReplies([reply.id])
            onFailed?.()
            toast.error(`${t('Failed to post')}: ${(error as Error)?.message ?? error}`, {
              duration: 10_000
            })
          }
        })()
        return true
      } catch (error) {
        toast.error(`${t('Failed to post')}: ${(error as Error)?.message ?? error}`)
        return false
      }
    },
    [
      parentEvent,
      pubkey,
      signEvent,
      addReplies,
      removeReplies,
      mutePubkeySet,
      defaultExpiration,
      getExpirationTimestamp,
      t
    ]
  )
}
