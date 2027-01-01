import { lazyPart } from '@/lib/lazy-part'
import { useState } from 'react'

export type TInviteShareProps = {
  pubkey: string
  open: boolean
  setOpen: (open: boolean) => void
}

const InviteShareWindow = lazyPart<TInviteShareProps>(() => import('./InviteShareWindow'))

/** Your invite, as a link to send and a code to hold up. */
export default function InviteShare(props: TInviteShareProps) {
  const [wasOpened, setWasOpened] = useState(props.open)
  if (props.open && !wasOpened) setWasOpened(true)
  return wasOpened ? <InviteShareWindow {...props} /> : null
}
