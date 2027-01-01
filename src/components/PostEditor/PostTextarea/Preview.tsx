import { transformCustomEmojisInContent } from '@/lib/draft-event'
import { createFakeEvent } from '@/lib/event'
import { useNostr } from '@/providers/NostrProvider'
import type { ImageAttachment } from '@/services/post-editor-cache.service'
import dayjs from 'dayjs'
import { useMemo } from 'react'
import Content from '../../Content'
import { FormattedTimestamp } from '../../FormattedTimestamp'
import { SimpleUserAvatar } from '../../UserAvatar'
import { SimpleUsername } from '../../Username'
import { buildImageAttachmentImetaTag } from '../post-content/submission'

export default function Preview({
  content,
  images = [],
  withFace = false
}: {
  content: string
  images?: ImageAttachment[]
  /** On a phone your photo already stands beside the words. */
  withFace?: boolean
}) {
  const { pubkey } = useNostr()
  const { content: processedContent, emojiTags } = useMemo(
    () => transformCustomEmojisInContent(content),
    [content]
  )

  // Create imeta tags for images
  const imetaTags = useMemo(() => {
    return images.map(buildImageAttachmentImetaTag)
  }, [images])

  const event = useMemo(
    () =>
      createFakeEvent({
        content: processedContent,
        tags: [...emojiTags, ...imetaTags],
        created_at: dayjs().unix()
      }),
    [processedContent, emojiTags, imetaTags]
  )

  return (
    <div className="w-note">
      {withFace && pubkey && <SimpleUserAvatar userId={pubkey} className="w-note-face" />}
      <div>
        {pubkey && (
          <div className="qn-who">
            <SimpleUsername userId={pubkey} className="qn-name" />
            <FormattedTimestamp timestamp={event.created_at} short />
          </div>
        )}
        <Content event={event} className="pointer-events-none" mustLoadMedia />
      </div>
    </div>
  )
}
