import { ExtendedKind } from '@/constants'
import {
  EmbeddedEmojiParser,
  EmbeddedEventParser,
  EmbeddedMentionParser,
  EmbeddedUrlParser,
  parseContent
} from '@/lib/content-parser'
import { getImetaInfosFromEvent } from '@/lib/event'
import { getMediaKind } from '@/lib/media-kind'
import { cn } from '@/lib/utils'
import { TEmoji, TImetaInfo } from '@/types'
import { Event } from 'nostr-tools'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { EmbeddedMentionText } from '../Embedded'
import Emoji from '../Emoji'
import PreviewMedia from './PreviewMedia'

const LINKS = new Set(['url', 'image', 'images', 'media', 'youtube'])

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
  const { nodes, media } = useMemo(() => {
    const known = new Map(
      (event ? getImetaInfosFromEvent(event) : []).map((info) => [info.url, info])
    )
    const isVoice = event?.kind === ExtendedKind.VOICE || event?.kind === ExtendedKind.VOICE_COMMENT
    const media: TImetaInfo[] = []
    const nodes = parseContent(content, [
      EmbeddedUrlParser,
      EmbeddedEventParser,
      EmbeddedMentionParser,
      EmbeddedEmojiParser
    ]).map((node) => {
      if (!LINKS.has(node.type)) return node
      const found = [node.data].flat().map((url) => {
        const info: TImetaInfo = known.get(url) ?? { url, pubkey: event?.pubkey }
        // A voice note is always sound, whatever its address ends with.
        return isVoice ? { ...info, mimeType: 'audio/mp4' } : info
      })
      // An ordinary link stays among the words.
      if (!found.every(getMediaKind)) return node
      media.push(...found)
      return { type: 'text' as const, data: ' ' }
    })
    return { nodes, media }
  }, [content, event])
  const hasWords = nodes.some((node) => node.type !== 'text' || node.data.trim())

  const words = (
    <span className={cn('pointer-events-none', className)}>
      {nodes.map((node, index) => {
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
      <PreviewMedia items={media} />
    </>
  )
}
