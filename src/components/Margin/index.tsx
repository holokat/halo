import NoteInteractions from '@/components/NoteInteractions'
import ReplyNote from '@/components/ReplyNote'
import ReplyNoteList from '@/components/ReplyNoteList'
import { useVisibleReplies } from '@/hooks/useVisibleReplies'
import { useFollowList } from '@/providers/FollowListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { Event } from 'nostr-tools'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import MarginWrite from './MarginWrite'

const spoken = (reply: Event) =>
  reply.content
    .replace(/https?:\/\/\S+|nostr:\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/** The best thing anyone said back: people you follow first, then replies with something in them. */
function pickReplies(replies: Event[], followings: Set<string>, author: string, count: number) {
  return replies
    .map((reply) => {
      const length = spoken(reply).length
      return {
        reply,
        score:
          (length < 12 ? -4 : length < 320 ? 1 : 0) +
          (followings.has(reply.pubkey) ? 3 : 0) +
          (reply.pubkey === author ? -1 : 0)
      }
    })
    .filter(({ score }) => score > -2)
    .sort((a, b) => b.score - a.score || a.reply.created_at - b.reply.created_at)
    .slice(0, count)
    .map(({ reply }) => reply)
}

export default function Margin({
  event,
  page = false,
  pageIndex,
  open,
  setOpen,
  writing,
  setWriting,
  quote,
  roomFor = 1
}: {
  event: Event
  /** On a note's own page the margin also holds its reposts, reactions and quotes. */
  page?: boolean
  pageIndex?: number
  open: boolean
  setOpen: (open: boolean) => void
  writing: boolean
  setWriting: (writing: boolean) => void
  quote?: string
  roomFor?: number
}) {
  const { t } = useTranslation()
  const { checkLogin } = useNostr()
  const { followings } = useFollowList()
  const replies = useVisibleReplies(event)
  const best = useMemo(
    () => (open || page ? [] : pickReplies(replies, new Set(followings), event.pubkey, roomFor)),
    [replies, followings, event.pubkey, open, page, roomFor]
  )

  return (
    <aside
      className="qn-margin"
      aria-label={t('Replies')}
      onClick={(e) => {
        if (!page) e.stopPropagation()
      }}
    >
      {/* Above the replies, so it is in sight however many there are. */}
      {writing && <MarginWrite event={event} quote={quote} onDone={() => setWriting(false)} />}
      {page ? (
        <NoteInteractions event={event} pageIndex={pageIndex} />
      ) : open && replies.length > 0 ? (
        <div className="qm-come">
          <ReplyNoteList event={event} />
        </div>
      ) : (
        best.length > 0 && (
          <div className="qm">
            {best.map((reply) => (
              <ReplyNote key={reply.id} event={reply} preview onClick={() => setOpen(true)} />
            ))}
          </div>
        )
      )}
      {!writing && (
        <button
          type="button"
          className="qm-pen"
          onClick={() => void checkLogin(() => setWriting(true))}
        >
          {t('Write in the margin', { defaultValue: 'Write in the margin' })}
        </button>
      )}
    </aside>
  )
}
