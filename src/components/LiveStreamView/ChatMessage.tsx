import Content from '@/components/Content'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import { Event as NostrEvent } from 'nostr-tools'

export function ChatMessage({ event }: { event: NostrEvent }) {
  return (
    <div className="q-live-message">
      <UserAvatar userId={event.pubkey} size="small" />
      <div className="min-w-0">
        <Username userId={event.pubkey} className="max-w-full truncate text-muted-foreground" />
        <Content content={event.content} className="break-words" />
      </div>
    </div>
  )
}
