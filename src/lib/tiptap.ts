import customEmojiService from '@/services/custom-emoji.service'
import { emojis, shortcodeToEmoji } from '@tiptap/extension-emoji'
import { JSONContent } from '@tiptap/react'
import { nip19 } from 'nostr-tools'
import { COMPOSER_QUOTE_NODE, serializeComposerQuote } from './composer-quotes'
import { formatNpub } from './pubkey'

export function parseEditorJsonToText(node?: JSONContent) {
  const text = _parseEditorJsonToText(node).trim()
  const regex = /(?:^|\s)(nevent|naddr|nprofile|npub)1[a-zA-Z0-9]+/g

  return text.replace(regex, (match) => {
    const trimmed = match.trim()
    const leadingSpace = match.startsWith(' ') ? ' ' : ''

    try {
      nip19.decode(trimmed)
      return `${leadingSpace}nostr:${trimmed}`
    } catch {
      return match
    }
  })
}

function _parseEditorJsonToText(node?: JSONContent): string {
  if (!node) return ''

  if (typeof node === 'string') return node

  if (node.type === 'text') {
    return node.text || ''
  }

  if (node.type === 'hardBreak') {
    return '\n'
  }

  if (Array.isArray(node.content)) {
    return (
      node.content.map(_parseEditorJsonToText).join('') + (node.type === 'paragraph' ? '\n' : '')
    )
  }

  switch (node.type) {
    case 'paragraph':
      return '\n'
    case 'mention':
      return node.attrs ? `nostr:${node.attrs.id}` : ''
    case COMPOSER_QUOTE_NODE:
      return serializeComposerQuote(node.attrs?.id)
    case 'emoji':
      return parseEmojiNodeName(node.attrs?.name)
    default:
      return ''
  }
}

function parseEmojiNodeName(name?: string): string {
  if (!name) return ''
  if (customEmojiService.isCustomEmojiId(name)) {
    return `:${name}:`
  }
  const emoji = shortcodeToEmoji(name, emojis)
  return emoji ? (emoji.emoji ?? '') : ''
}

const MENTION = /(nostr:(?:npub1[a-z0-9]{58}|nprofile1[a-z0-9]+))/

/** The way back: a note's text as the editor holds it, with people as people. */
export function parseTextToEditorJson(text: string): JSONContent {
  return {
    type: 'doc',
    content: text.split('\n').map((line) => ({
      type: 'paragraph',
      content: line
        .split(MENTION)
        .filter(Boolean)
        .map((part) => {
          if (!MENTION.test(part)) return { type: 'text', text: part }
          const id = part.slice('nostr:'.length)
          return { type: 'mention', attrs: { id, label: formatNpub(id) } }
        })
    }))
  }
}
