import { BIG_RELAY_URLS, ExtendedKind } from '@/constants'
import { isReplyNoteEvent } from '@/lib/event'
import client from '@/services/client.service'
import { Event, kinds } from 'nostr-tools'

const WAIT_MS = 180
const MAX_IDS = 40

/**
 * Gathers the notes that come into view and asks for all their replies in one request,
 * so the margin can show a conversation without a query for every note.
 */
class ReplyPreviewService {
  private asked = new Set<string>()
  private queue = new Set<string>()
  private timer: ReturnType<typeof setTimeout> | null = null

  want(id: string, onReplies: (events: Event[]) => void) {
    if (this.asked.has(id)) return
    this.asked.add(id)
    this.queue.add(id)
    if (this.timer) return
    this.timer = setTimeout(() => {
      this.timer = null
      void this.flush(onReplies)
    }, WAIT_MS)
  }

  private async flush(onReplies: (events: Event[]) => void) {
    const ids = Array.from(this.queue).slice(0, MAX_IDS)
    ids.forEach((id) => this.queue.delete(id))
    if (!ids.length) return
    try {
      const events = await client.fetchEvents(
        BIG_RELAY_URLS,
        { '#e': ids, kinds: [kinds.ShortTextNote, ExtendedKind.COMMENT], limit: 400 },
        { cache: true, timeoutMs: 6000 }
      )
      // Nothing at all may just mean no relay answered: ask again next time.
      if (!events.length) ids.forEach((id) => this.asked.delete(id))
      const replies = events.filter((event) => isReplyNoteEvent(event))
      if (replies.length) onReplies(replies)
    } catch {
      ids.forEach((id) => this.asked.delete(id))
    }
    if (this.queue.size) void this.flush(onReplies)
  }
}

export default new ReplyPreviewService()
