import {
  EmbeddedHashtagParser,
  EmbeddedMentionParser,
  EmbeddedUrlParser,
  EmbeddedWebsocketUrlParser,
  parseContent
} from '@/lib/content-parser'
import { cn } from '@/lib/utils'
import { useCollapseLongNotes } from '@/providers/CollapseLongNotesProvider'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  EmbeddedHashtag,
  EmbeddedMention,
  EmbeddedNormalUrl,
  EmbeddedWebsocketUrl
} from '../Embedded'

const LONG_LINES = 7

export default function ProfileAbout({
  about,
  className,
  clip = false
}: {
  about?: string
  className?: string
  /** Show the start of a long text, with the rest one press away. */
  clip?: boolean
}) {
  const { t } = useTranslation()
  const { collapseLongNotes } = useCollapseLongNotes()
  const [full, setFull] = useState(false)
  const lines = (about ?? '').split('\n').reduce((sum, line) => sum + 1 + line.length / 60, 0)
  const isClipped = clip && collapseLongNotes && !full && lines > LONG_LINES + 3
  const aboutNodes = useMemo(() => {
    if (!about) return null

    const nodes = parseContent(about, [
      EmbeddedWebsocketUrlParser,
      EmbeddedUrlParser,
      EmbeddedHashtagParser,
      EmbeddedMentionParser
    ])
    return nodes.map((node, index) => {
      if (node.type === 'url') {
        return <EmbeddedNormalUrl key={index} url={node.data} />
      }
      if (node.type === 'websocket-url') {
        return <EmbeddedWebsocketUrl key={index} url={node.data} />
      }
      if (node.type === 'hashtag') {
        return <EmbeddedHashtag key={index} hashtag={node.data} />
      }
      if (node.type === 'mention') {
        return <EmbeddedMention key={index} userId={node.data.split(':')[1]} />
      }
      return node.data
    })
  }, [about])

  return (
    <div>
      <div className={cn(className, isClipped && 'line-clamp-[7]')}>{aboutNodes}</div>
      {isClipped && (
        <button type="button" className="qn-more" onClick={() => setFull(true)}>
          {t('Continue reading', { defaultValue: 'Continue reading' })}
        </button>
      )}
    </div>
  )
}
