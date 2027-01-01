import type { TScheduledPost } from '@/services/scheduled-posts.service'
import { Event } from 'nostr-tools'
import { Dispatch, lazy, Suspense, useState } from 'react'

const loadEditor = () => import('./PostEditorDialog')
const PostEditorDialog = lazy(loadEditor)

/** Fetch the editor before it is asked for, so Write opens at once. */
export const preloadPostEditor = () => loadEditor().catch(() => undefined)

export default function PostEditor(props: {
  defaultContent?: string
  initialMentionIds?: string[]
  parentEvent?: Event
  quotedEvent?: Event
  open: boolean
  setOpen: Dispatch<boolean>
  openFrom?: string[]
  scheduledPost?: TScheduledPost
  onPosted?: () => void
}) {
  // Stays mounted after the first open, so closing can animate and drafts are kept.
  const [wasOpened, setWasOpened] = useState(props.open)
  if (props.open && !wasOpened) setWasOpened(true)
  if (!wasOpened) return null

  return (
    <Suspense fallback={null}>
      <PostEditorDialog {...props} />
    </Suspense>
  )
}
