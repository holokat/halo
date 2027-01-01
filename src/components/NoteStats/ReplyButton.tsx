import { useVisibleReplies } from '@/hooks/useVisibleReplies'
import { useNostr } from '@/providers/NostrProvider'
import { IconBubble2 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBubble2'
import { Event } from 'nostr-tools'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import PostEditor from '../PostEditor'
import { formatCount } from './utils'

export default function ReplyButton({
  event,
  onReply,
  expanded
}: {
  event: Event
  /** Where a note has a margin, replying happens there instead of in the editor. */
  onReply?: (hasReplies: boolean) => void
  expanded?: boolean
}) {
  const { t } = useTranslation()
  const { pubkey, checkLogin } = useNostr()
  const replies = useVisibleReplies(event)
  const [open, setOpen] = useState(false)
  const label = replies.length
    ? `${replies.length} ${replies.length === 1 ? t('reply') : t('replies')}`
    : t('Reply')
  const hasReplied = !!pubkey && replies.some((reply) => reply.pubkey === pubkey)

  return (
    <>
      <button
        type="button"
        data-act="reply"
        title={t('Reply')}
        aria-label={label}
        aria-pressed={hasReplied}
        aria-expanded={expanded}
        onClick={(e) => {
          e.stopPropagation()
          if (onReply) {
            onReply(replies.length > 0)
            return
          }
          checkLogin(() => setOpen(true))
        }}
      >
        <IconBubble2 />
        {replies.length > 0 && formatCount(replies.length)}
      </button>
      {!onReply && <PostEditor parentEvent={event} open={open} setOpen={setOpen} />}
    </>
  )
}
