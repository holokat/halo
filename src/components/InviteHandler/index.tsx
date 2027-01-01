import { useEffect, useRef, useState } from 'react'
import { useOptionalNostr } from '@/providers/NostrProvider'
import InviteView from '@/components/InviteView'
import { decodeInviteNpub, removeInviteParam } from '@/lib/invite'

/** Opens the invite somebody arrived with (?invite=npub), once we know whether they have an account. */
export default function InviteHandler() {
  const nostr = useOptionalNostr()
  const isInitialized = nostr?.isInitialized ?? false
  const hasProcessedInvite = useRef(false)
  const [open, setOpen] = useState(false)
  const [inviterPubkey, setInviterPubkey] = useState<string | null>(null)

  useEffect(() => {
    if (!isInitialized || hasProcessedInvite.current) return

    const currentUrl = new URL(window.location.href)
    const inviter = decodeInviteNpub(currentUrl.searchParams.get('invite'))
    if (!inviter) return

    hasProcessedInvite.current = true
    window.history.replaceState({}, '', removeInviteParam(currentUrl))
    setInviterPubkey(inviter)
    setOpen(true)
  }, [isInitialized])

  if (!nostr || !inviterPubkey) return null
  return <InviteView inviterPubkey={inviterPubkey} open={open} onClose={() => setOpen(false)} />
}
