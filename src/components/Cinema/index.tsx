import { lazy, Suspense } from 'react'
import { useCinemaShowing } from './store'

const Room = lazy(() => import('./Room'))

/** Nothing of Cinema is loaded until the first photo is opened. */
export default function Cinema() {
  const showing = useCinemaShowing()
  if (!showing) return null
  return (
    <Suspense fallback={<div className="c-room" />}>
      <Room showing={showing} />
    </Suspense>
  )
}
