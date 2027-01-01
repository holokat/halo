import { Dispatch, lazy, Suspense, useState } from 'react'

const loadLogin = () => import('./LoginDialogContent')
const LoginDialogContent = lazy(loadLogin)

export const preloadLoginDialog = () => loadLogin().catch(() => undefined)

export default function LoginDialog(props: { open: boolean; setOpen: Dispatch<boolean> }) {
  const [wasOpened, setWasOpened] = useState(props.open)
  if (props.open && !wasOpened) setWasOpened(true)
  if (!wasOpened) return null

  return (
    <Suspense fallback={null}>
      <LoginDialogContent {...props} />
    </Suspense>
  )
}
