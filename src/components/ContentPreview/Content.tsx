import {
  EmbeddedEmojiParser,
  EmbeddedEventParser,
  EmbeddedMentionParser,
  EmbeddedUrlParser,
  parseContent
} from '@/lib/content-parser'
import { getImetaInfosFromEvent } from '@/lib/event'
import { cn } from '@/lib/utils'
import { TEmoji } from '@/types'
import { Event } from 'nostr-tools'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { EmbeddedMentionText } from '../Embedded'
import Emoji from '../Emoji'
import PreviewPhotos from './PreviewPhotos'

export default function Content({
  content,
  event,
  className,
  emojiInfos
}: {
  content: string
  /** The note the words are from, which knows more about its photos. */
  event?: Event
  className?: string
  emojiInfos?: TEmoji[]
}) {
  const { t } = useTranslation()
  const nodes = useMemo(() => {
    return parseContent(content, [
      EmbeddedUrlParser,
      EmbeddedEventParser,
      EmbeddedMentionParser,
      EmbeddedEmojiParser
    ])
  }, [content])
  const photos = useMemo(() => {
    const known = new Map(
      (event ? getImetaInfosFromEvent(event) : []).map((photo) => [photo.url, photo])
    )
    return nodes
      .filter((node) => node.type === 'image' || node.type === 'images')
      .flatMap((node) => node.data)
      .map((url) => known.get(url) ?? { url, pubkey: event?.pubkey })
  }, [nodes, event])
  const hasWords = nodes.some(
    (node) =>
      node.type !== 'image' &&
      node.type !== 'images' &&
      !(node.type === 'text' && !node.data.trim())
  )

  const words = (
    <span className={cn('pointer-events-none', className)}>
      {nodes.map((node, index) => {
        if (node.type === 'image' || node.type === 'images') return ' '
        if (node.type === 'media') {
          return index > 0 ? ` [${t('Media')}]` : `[${t('Media')}]`
        }
        if (node.type === 'event') {
          return index > 0 ? ` [${t('Note')}]` : `[${t('Note')}]`
        }
        if (node.type === 'mention') {
          return <EmbeddedMentionText key={index} userId={node.data.split(':')[1]} />
        }
        if (node.type === 'emoji') {
          const shortcode = node.data.split(':')[1]
          const emoji = emojiInfos?.find((e) => e.shortcode === shortcode)
          if (!emoji) return node.data
          return <Emoji key={index} emoji={emoji} classNames={{ img: 'size-4' }} />
        }
        return node.data
      })}
    </span>
  )

  return (
    <>
      {hasWords && words}
      <PreviewPhotos photos={photos} />
    </>
  )
}
