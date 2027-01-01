import {
  EmbeddedEmojiParser,
  EmbeddedEventParser,
  EmbeddedHashtagParser,
  EmbeddedMentionParser,
  EmbeddedStockSymbolParser,
  EmbeddedUrlParser,
  EmbeddedWebsocketUrlParser,
  normalizeParsedContentNodes,
  parseContent
} from '@/lib/content-parser'
import { getImetaInfosFromEvent } from '@/lib/event'
import { encodeQuoteReference, getRenderableQuoteReferences } from '@/lib/event-references'
import { getEmojiInfosFromEmojiTags, getImetaInfoFromImetaTag } from '@/lib/tag'
import { cn } from '@/lib/utils'
import mediaUpload from '@/services/media-upload.service'
import { TImetaInfo } from '@/types'
import { Event } from 'nostr-tools'
import { Fragment, ReactNode, useMemo, useRef, useState } from 'react'
import {
  EmbeddedHashtag,
  EmbeddedMention,
  EmbeddedNormalUrl,
  EmbeddedNote,
  EmbeddedStockSymbol,
  EmbeddedWebsocketUrl
} from '../Embedded'
import Emoji from '../Emoji'
import ImageGallery from '../ImageGallery'
import MediaPlayer from '../MediaPlayer'
import RelayPreview from '../RelayPreview'
import Translated from '../Translated'
import WebPreview from '../WebPreview'
import YoutubeEmbeddedPlayer from '../YoutubeEmbeddedPlayer'
import { useCollapseLongNotes } from '@/providers/CollapseLongNotesProvider'
import { useTextOnlyMode } from '@/providers/TextOnlyModeProvider'
import { useNoteTranslation } from '@/hooks/useNoteTranslation'
import { useTranslation } from 'react-i18next'

const LONG = 460
const FIRST_PART = 320
/** How much of a clipped note is worth translating before somebody carries on reading. */
const CLIPPED_TRANSLATION = 700
/** Names, tags and emoji take room too, and a new line takes most of one. */
const INLINE_LENGTH = 10
const LINE_LENGTH = 45
const roomTaken = (text: string) => text.length + (text.split('\n').length - 1) * LINE_LENGTH
const BLOCKS = new Set(['image', 'images', 'media', 'event', 'youtube'])

/** Cuts a long text at a word, for notes that continue. */
function firstPart(text: string, length: number) {
  if (roomTaken(text) <= length) return text
  let end = 0
  for (let taken = 0; end < text.length && taken < length; end++) {
    taken += text[end] === '\n' ? LINE_LENGTH + 1 : 1
  }
  const cut = text.slice(0, end)
  return `${cut.slice(0, Math.max(cut.search(/\s\S*$/), cut.length * 0.7)).trimEnd()}…`
}

export default function Content({
  event,
  content,
  className,
  mustLoadMedia,
  compactMedia = false,
  clip = false,
  stroke
}: {
  event?: Event
  content?: string
  className?: string
  mustLoadMedia?: boolean
  compactMedia?: boolean
  /** Show only the beginning of a long note, with a way to carry on. */
  clip?: boolean
  /** The pencil line drawn beside the words of a note you like. */
  stroke?: ReactNode
}) {
  const { textOnlyMode } = useTextOnlyMode()
  const { collapseLongNotes } = useCollapseLongNotes()
  const [full, setFull] = useState(false)
  const [loadedMedia, setLoadedMedia] = useState<Set<string>>(new Set())
  const { t } = useTranslation()

  const handleLoadMedia = (url: string) => {
    setLoadedMedia((prev) => new Set(prev).add(url))
  }

  const {
    nodes: writtenNodes,
    allImages,
    mediaInfoByUrl,
    lastNormalUrl,
    relayUrls,
    emojiInfos,
    totalMediaCount,
    fallbackQuotes
  } = useMemo(() => {
    const _content = event?.content ?? content ?? ''

    const imetaInfos = event ? getImetaInfosFromEvent(event) : []
    const imetaInfoMap = new Map(imetaInfos.map((info) => [info.url, info]))
    const parsedNodes = parseContent(_content, [
      EmbeddedUrlParser,
      EmbeddedWebsocketUrlParser,
      EmbeddedEventParser,
      EmbeddedMentionParser,
      EmbeddedStockSymbolParser,
      EmbeddedHashtagParser,
      EmbeddedEmojiParser
    ])
    const nodes = normalizeParsedContentNodes(
      parsedNodes.map((node) => {
        if (node.type !== 'url') return node

        const imetaInfo = imetaInfoMap.get(node.data)
        if (!imetaInfo?.mimeType) return node

        if (imetaInfo.mimeType.startsWith('image/')) {
          return { type: 'image', data: node.data }
        }

        if (imetaInfo.mimeType.startsWith('video/') || imetaInfo.mimeType.startsWith('audio/')) {
          return { type: 'media', data: node.data }
        }

        return node
      })
    )

    const allImages = nodes
      .map((node) => {
        if (node.type === 'image') {
          const imageInfo = imetaInfos.find((image) => image.url === node.data)
          if (imageInfo) {
            return imageInfo
          }
          const tag = mediaUpload.getImetaTagByUrl(node.data)
          return tag
            ? getImetaInfoFromImetaTag(tag, event?.pubkey)
            : { url: node.data, pubkey: event?.pubkey }
        }
        if (node.type === 'images') {
          const urls = Array.isArray(node.data) ? node.data : [node.data]
          return urls.map((url) => {
            const imageInfo = imetaInfos.find((image) => image.url === url)
            return imageInfo ?? { url, pubkey: event?.pubkey }
          })
        }
        return null
      })
      .filter(Boolean)
      .flat() as TImetaInfo[]

    const emojiInfos = getEmojiInfosFromEmojiTags(event?.tags)

    const lastNormalUrlNode = nodes.findLast((node) => node.type === 'url')
    const lastNormalUrl =
      typeof lastNormalUrlNode?.data === 'string' ? lastNormalUrlNode.data : undefined

    const relayUrls = nodes.reduce<string[]>((urls, node) => {
      if (node.type === 'websocket-url') {
        urls.push(node.data)
      }
      return urls
    }, [])

    const fallbackQuotes = event
      ? getRenderableQuoteReferences({
          content: _content,
          tags: event.tags
        }).map((ref) => encodeQuoteReference(ref))
      : []

    // Count total media items (images, videos, youtube)
    const totalMediaCount = nodes.reduce((count, node) => {
      if (node.type === 'image') return count + 1
      if (node.type === 'images') {
        return count + (Array.isArray(node.data) ? node.data.length : 1)
      }
      if (node.type === 'media' || node.type === 'youtube') return count + 1
      return count
    }, 0)

    return {
      nodes,
      allImages,
      mediaInfoByUrl: imetaInfoMap,
      emojiInfos,
      lastNormalUrl,
      relayUrls,
      totalMediaCount,
      fallbackQuotes
    }
  }, [event, content])

  const root = useRef<HTMLDivElement>(null)
  const writtenTexts = useMemo(
    () => writtenNodes.filter((node) => node.type === 'text').map((node) => node.data as string),
    [writtenNodes]
  )
  const mayClip = clip && collapseLongNotes && !full
  const translation = useNoteTranslation(
    event,
    writtenTexts,
    mayClip ? CLIPPED_TRANSLATION : Infinity,
    root
  )
  const translatedTexts = translation?.texts
  // Only the words change. Names, links, tags and photos stay as they were.
  const nodes = useMemo(() => {
    if (!translatedTexts) return writtenNodes
    let index = 0
    return writtenNodes.map((node) =>
      node.type === 'text' ? { ...node, data: translatedTexts[index++] } : node
    )
  }, [writtenNodes, translatedTexts])

  if ((!nodes || nodes.length === 0) && (!fallbackQuotes || fallbackQuotes.length === 0)) {
    return null
  }

  let imageIndex = 0
  const renderNode = (node: (typeof nodes)[number], index: number): ReactNode => {
    if (node.type === 'image' || node.type === 'images') {
      const start = imageIndex
      const end = imageIndex + (Array.isArray(node.data) ? node.data.length : 1)
      imageIndex = end

      if (textOnlyMode) {
        const urls = Array.isArray(node.data) ? node.data : [node.data]
        return urls.map((url, i) => {
          const isLoaded = loadedMedia.has(url)
          if (isLoaded) {
            const singleImageIndex = allImages.findIndex((img) => img.url === url)
            if (singleImageIndex >= 0) {
              return (
                <ImageGallery
                  key={`${index}-${i}`}
                  images={[allImages[singleImageIndex]]}
                  start={0}
                  end={1}
                  mustLoad
                  compactMedia={compactMedia}
                  event={event}
                />
              )
            }
          }
          return (
            <HiddenMediaChip
              key={`${index}-${i}`}
              label="Image hidden"
              showLabel={t('Show', { defaultValue: 'Show' })}
              onShow={() => handleLoadMedia(url)}
            />
          )
        })
      }

      return (
        <ImageGallery
          key={index}
          images={allImages}
          start={start}
          end={end}
          mustLoad={mustLoadMedia}
          compactMedia={compactMedia}
          event={event}
        />
      )
    }
    if (node.type === 'media') {
      const localImetaTag = mediaUpload.getImetaTagByUrl(node.data)
      const mediaInfo =
        mediaInfoByUrl.get(node.data) ??
        (localImetaTag ? getImetaInfoFromImetaTag(localImetaTag, event?.pubkey) : undefined)
      if (textOnlyMode) {
        const isLoaded = loadedMedia.has(node.data)
        if (isLoaded) {
          return (
            <MediaPlayer
              className="mt-4"
              key={index}
              src={node.data}
              pubkey={event?.pubkey}
              mustLoad
              compactMedia={compactMedia}
              isGifLike={!!mediaInfo?.gifLoop}
            />
          )
        }
        return (
          <HiddenMediaChip
            key={index}
            label="Video hidden"
            showLabel={t('Show', { defaultValue: 'Show' })}
            onShow={() => handleLoadMedia(node.data)}
          />
        )
      }
      return (
        <MediaPlayer
          className="mt-4"
          key={index}
          src={node.data}
          pubkey={event?.pubkey}
          mustLoad={mustLoadMedia}
          compactMedia={compactMedia}
          isGifLike={!!mediaInfo?.gifLoop}
        />
      )
    }
    if (node.type === 'url') {
      return <EmbeddedNormalUrl url={node.data} key={index} />
    }
    if (node.type === 'websocket-url') {
      return <EmbeddedWebsocketUrl url={node.data} key={index} />
    }
    if (node.type === 'event') {
      const id = node.data.split(':')[1]
      return <EmbeddedNote key={index} noteId={id} />
    }
    if (node.type === 'mention') {
      return <EmbeddedMention key={index} userId={node.data.split(':')[1]} />
    }
    if (node.type === 'hashtag') {
      return <EmbeddedHashtag hashtag={node.data} key={index} />
    }
    if (node.type === 'stock-symbol') {
      return <EmbeddedStockSymbol key={index} symbol={node.data} />
    }
    if (node.type === 'emoji') {
      const shortcode = node.data.split(':')[1]
      const emoji = emojiInfos.find((e) => e.shortcode === shortcode)
      if (!emoji) return node.data
      return <Emoji classNames={{ img: 'mb-1' }} emoji={emoji} key={index} />
    }
    if (node.type === 'youtube') {
      if (textOnlyMode) {
        const isLoaded = loadedMedia.has(node.data)
        if (isLoaded) {
          return (
            <YoutubeEmbeddedPlayer
              key={index}
              url={node.data}
              pubkey={event?.pubkey}
              className="mt-4"
              mustLoad
              isSingleMedia={totalMediaCount <= 2}
            />
          )
        }
        return (
          <HiddenMediaChip
            key={index}
            label="Video hidden"
            showLabel={t('Show', { defaultValue: 'Show' })}
            onShow={() => handleLoadMedia(node.data)}
          />
        )
      }
      return (
        <YoutubeEmbeddedPlayer
          key={index}
          url={node.data}
          pubkey={event?.pubkey}
          className="mt-4"
          mustLoad={mustLoadMedia}
          isSingleMedia={totalMediaCount <= 2}
        />
      )
    }
    return null
  }

  const textLength = nodes.reduce(
    (length, node) => length + (node.type === 'text' ? node.data.length : 0),
    0
  )
  const roomNeeded = nodes.reduce(
    (room, node) =>
      room +
      (node.type === 'text' ? roomTaken(node.data) : BLOCKS.has(node.type) ? 0 : INLINE_LENGTH),
    0
  )
  const isClipped = mayClip && roomNeeded > LONG
  const isShort = textLength <= 90 && nodes.filter((node) => !BLOCKS.has(node.type)).length <= 3
  const firstText = nodes[0]?.type === 'text' ? nodes[0].data : ''
  const isTall = !isClipped && textLength > LONG && /^\p{L}/u.test(firstText.trimStart())

  // Words are set as text; photos, players and quoted notes stand between them on their own.
  const parts: { words: boolean; items: ReactNode[] }[] = []
  /** The part after which the note says it was translated. */
  let wordsEnd = -1
  const place = (words: boolean, item: ReactNode) => {
    const last = parts[parts.length - 1]
    if (words && last?.words) last.items.push(item)
    else parts.push({ words, items: [item] })
  }

  let room = isClipped ? FIRST_PART : Infinity
  nodes.forEach((node, index) => {
    if (node.type !== 'text') {
      const isBlock = BLOCKS.has(node.type)
      if (!isBlock && room <= 0) return
      const item = renderNode(node, index)
      // In text-only mode a hidden photo is a line of words, until you ask to see it.
      const isHidden = textOnlyMode && ![node.data].flat().some((url) => loadedMedia.has(url))
      if (item) place(!isBlock || isHidden, item)
      return
    }
    if (room <= 0) return
    let text = node.data
    const before = nodes[index - 1]
    const after = nodes[index + 1]
    if (!before || BLOCKS.has(before.type)) text = text.trimStart()
    if (!after || BLOCKS.has(after.type)) text = text.trimEnd()
    if (!text) return
    if (index === 0) {
      const quoted = text.match(/^(?:>[^\n]*(?:\n|$))+/)?.[0]
      if (quoted) {
        place(
          false,
          <blockquote key="quoted" className="qm-q">
            {quoted.replace(/^> ?/gm, '').trim()}
          </blockquote>
        )
        text = text.slice(quoted.length).trimStart()
      }
    }
    place(true, <Fragment key={index}>{firstPart(text, room)}</Fragment>)
    wordsEnd = parts.length - 1
    room -= text.length
    if (room <= 0) {
      place(
        false,
        <button
          key="more"
          type="button"
          className="qn-more"
          onClick={(e) => {
            e.stopPropagation()
            setFull(true)
          }}
        >
          {t('Continue reading', { defaultValue: 'Continue reading' })}
        </button>
      )
      wordsEnd = parts.length - 1
    }
  })
  const firstWords = parts.findIndex((part) => part.words)
  const isTranslated = !!translatedTexts

  return (
    <div
      ref={root}
      className={cn('min-w-0 max-w-full', className)}
      data-translated={isTranslated || undefined}
    >
      {parts.map((part, index) => {
        const shown = part.words ? (
          <div
            // Words that change language come in softly.
            key={`${index}-${isTranslated}`}
            className="qr relative whitespace-pre-wrap"
            data-short={isShort}
            data-tall={isTall && index === 0}
            data-turned={!!translation && translation.status === 'done'}
          >
            {part.items}
            {index === firstWords && stroke}
          </div>
        ) : (
          <Fragment key={index}>{part.items}</Fragment>
        )
        if (index !== wordsEnd || !translation) return shown
        return [shown, <Translated key="translated" translation={translation} />]
      })}
      {firstWords < 0 && stroke}
      {fallbackQuotes?.map((quoteId, index) => (
        <EmbeddedNote key={`fallback-quote-${quoteId}-${index}`} noteId={quoteId} />
      ))}
      {!textOnlyMode && lastNormalUrl && !isClipped && (
        <WebPreview className="mt-4" url={lastNormalUrl} pubkey={event?.pubkey} />
      )}
      {!textOnlyMode && !!relayUrls?.length && <RelayPreview className="mt-4" urls={relayUrls} />}
    </div>
  )
}

function HiddenMediaChip({
  label,
  showLabel,
  onShow
}: {
  label: string
  showLabel?: string
  onShow?: () => void
}) {
  return (
    <span className="my-1 flex items-center gap-2 font-sans text-[15px] text-muted-foreground">
      {label}
      {onShow ? (
        <>
          <button
            type="button"
            className="text-foreground underline underline-offset-4"
            onClick={(event) => {
              event.preventDefault()
              event.stopPropagation()
              onShow()
            }}
          >
            {showLabel ?? 'Show'}
          </button>
        </>
      ) : null}
    </span>
  )
}
