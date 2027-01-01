import { lazyPart } from '@/lib/lazy-part'
import { useState } from 'react'

export type TInviteViewProps = {
  inviterPubkey: string
  open: boolean
  onClose: () => void
}

const InvitePage = lazyPart<TInviteViewProps>(() => import('./InvitePage'))

/** What somebody sees when they open an invite link. */
export default function InviteView(props: TInviteViewProps) {
  const [wasOpened, setWasOpened] = useState(props.open)
  if (props.open && !wasOpened) setWasOpened(true)
  return wasOpened ? <InvitePage {...props} /> : null
}
