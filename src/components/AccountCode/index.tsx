import { lazyPart } from '@/lib/lazy-part'
import { useState } from 'react'

export type TAccountCodeProps = {
  pubkey: string
  open: boolean
  setOpen: (open: boolean) => void
}

const AccountCodeWindow = lazyPart<TAccountCodeProps>(() => import('./AccountCodeWindow'))

/** Somebody's account as a QR code another Nostr app can scan. */
export default function AccountCode(props: TAccountCodeProps) {
  const [wasOpened, setWasOpened] = useState(props.open)
  if (props.open && !wasOpened) setWasOpened(true)
  return wasOpened ? <AccountCodeWindow {...props} /> : null
}
