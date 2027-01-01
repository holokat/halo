import { lazyPart } from '@/lib/lazy-part'
import { Dispatch, useState } from 'react'

const LoginDialogContent = lazyPart<{ open: boolean; setOpen: Dispatch<boolean> }>(
  () => import('./LoginDialogContent')
)

export const preloadLoginDialog = LoginDialogContent.preload

export default function LoginDialog(props: { open: boolean; setOpen: Dispatch<boolean> }) {
  const [wasOpened, setWasOpened] = useState(props.open)
  if (props.open && !wasOpened) setWasOpened(true)
  if (!wasOpened) return null

  return <LoginDialogContent {...props} />
}
