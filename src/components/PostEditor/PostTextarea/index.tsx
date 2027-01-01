import { parseEditorJsonToText } from '@/lib/tiptap'
import { getComposerFocusPosition, normalizeComposerQuotes } from '@/lib/composer-quotes'
import { cn } from '@/lib/utils'
import type { TSpoken } from '@/services/voice/words'
import customEmojiService from '@/services/custom-emoji.service'
import postEditorCache, { type ImageAttachment } from '@/services/post-editor-cache.service'
import { TEmoji } from '@/types'
import { HardBreak } from '@tiptap/extension-hard-break'
import History from '@tiptap/extension-history'
import Paragraph from '@tiptap/extension-paragraph'
import Placeholder from '@tiptap/extension-placeholder'
import Text from '@tiptap/extension-text'
import { TextSelection } from '@tiptap/pm/state'
import type { Content } from '@tiptap/react'
import { EditorContent, useEditor } from '@tiptap/react'
import Document from '@tiptap/extension-document'
import { Event } from 'nostr-tools'
import {
  Dispatch,
  forwardRef,
  SetStateAction,
  useEffect,
  useImperativeHandle,
  useMemo
} from 'react'
import { useTranslation } from 'react-i18next'
import { PasteFiles } from './PasteFiles'
import { showOpenWords, SpokenWords, typeSpokenWords } from './SpokenWords'
import Emoji from './Emoji'
import emojiSuggestion from './Emoji/suggestion'
import Mention from './Mention'
import mentionSuggestion from './Mention/suggestion'
import Gif from './Gif'
import gifSuggestion from './Gif/suggestion'
import Preview from './Preview'
import ImagePreview from '../ImagePreview'
import { TypedLink, useTypedAlong } from '../TypedAlong'
import { LiveMarks } from './LiveMarks'
import QuotedNote from './QuotedNote'

export type TPostTextareaHandle = {
  appendText: (text: string, addNewline?: boolean) => void
  insertText: (text: string) => void
  insertEmoji: (emoji: string | TEmoji) => void
  insertMention: (userId: string, position?: 'start' | 'end') => void
  replaceContent: (content: Content) => void
  focus: () => void
  /** Types settled speech where the cursor is. */
  typeSpokenWords: (spoken: TSpoken) => void
  /** Shows speech that may still change. */
  showOpenWords: (spoken: TSpoken) => void
}

const PostTextarea = forwardRef<
  TPostTextareaHandle,
  {
    text: string
    setText: Dispatch<SetStateAction<string>>
    defaultContent?: string
    parentEvent?: Event
    quotedEvent?: Event
    onSubmit?: () => void
    className?: string
    isMobileComposer?: boolean
    placeholder?: string
    onFiles?: (files: File[]) => void
    images?: ImageAttachment[]
    onRemoveImage?: (index: number) => void
    /** Show the note exactly as others will see it. */
    isPreviewing?: boolean
    onLeavePreview?: () => void
    /** Set while a scheduled note is being changed. */
    scheduledId?: string
  }
>(
  (
    {
      text = '',
      setText,
      defaultContent,
      parentEvent,
      quotedEvent,
      onSubmit,
      className,
      isMobileComposer = false,
      placeholder,
      onFiles,
      images = [],
      onRemoveImage,
      isPreviewing = false,
      onLeavePreview,
      scheduledId
    },
    ref
  ) => {
    const { t } = useTranslation()
    const cacheKey = { defaultContent, parentEvent, scheduledId }
    const typed = useTypedAlong(text)
    const composerPlaceholder = placeholder ?? t('Enter text, paste or upload media')
    const editorClassName = cn(
      isMobileComposer
        ? 'rounded-none border-0 bg-transparent p-0 text-[16px] leading-6 focus-visible:outline-none focus-visible:ring-0'
        : 'border-0 bg-transparent py-3 focus-visible:outline-none focus-visible:ring-0',
      className,
      '[&>p:first-child]:min-h-12'
    )
    const editor = useEditor({
      extensions: [
        Document,
        Paragraph,
        Text,
        History,
        HardBreak,
        QuotedNote.configure({ quotedEvent }),
        Placeholder.configure({
          placeholder: composerPlaceholder
        }),
        Emoji.configure({
          suggestion: emojiSuggestion
        }),
        Mention.configure({
          suggestion: mentionSuggestion
        }),
        Gif.configure({
          suggestion: gifSuggestion
        }),
        SpokenWords,
        LiveMarks,
        PasteFiles.configure({ onFiles: (files) => onFiles?.(files) })
      ],
      editorProps: {
        attributes: {
          class: editorClassName,
          'aria-label': composerPlaceholder,
          role: 'textbox',
          'aria-multiline': 'true'
        },
        handleKeyDown: (_view, event) => {
          // Handle Ctrl+Enter or Cmd+Enter for submit
          if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
            event.preventDefault()
            onSubmit?.()
            return true
          }
          return false
        },
        clipboardTextSerializer(content) {
          return parseEditorJsonToText(content.toJSON())
        }
      },
      content: normalizeComposerQuotes(postEditorCache.getPostContentCache(cacheKey)),
      onUpdate(props) {
        setText(parseEditorJsonToText(props.editor.getJSON()))
        postEditorCache.setPostContentCache(cacheKey, props.editor.getJSON())
      },
      onCreate(props) {
        setText(parseEditorJsonToText(props.editor.getJSON()))
        postEditorCache.setPostContentCache(cacheKey, props.editor.getJSON())
      }
    })

    useImperativeHandle(ref, () => ({
      focus: () => editor?.commands.focus('end'),
      appendText: (text: string, addNewline = false) => {
        if (editor) {
          let chain = editor
            .chain()
            .focus(getComposerFocusPosition(editor.state.doc))
            .insertContent(text)
          if (addNewline) {
            chain = chain.setHardBreak()
          }
          chain.run()
        }
      },
      insertText: (text: string) => {
        if (editor) {
          editor.chain().focus().insertContent(text).run()
        }
      },
      insertEmoji: (emoji: string | TEmoji) => {
        if (editor) {
          if (typeof emoji === 'string') {
            editor.chain().insertContent(emoji).run()
          } else {
            const emojiNode = editor.schema.nodes.emoji.create({
              name: customEmojiService.getEmojiId(emoji)
            })
            editor.chain().insertContent(emojiNode).insertContent(' ').run()
          }
        }
      },
      insertMention: (userId: string, position: 'start' | 'end' = 'end') => {
        if (editor) {
          let chain = editor.chain().focus()
          if (position === 'start') {
            chain = chain.command(({ tr, dispatch }) => {
              if (dispatch) {
                const selection = TextSelection.create(tr.doc, 1)
                tr.setSelection(selection)
                dispatch(tr)
              }
              return true
            })
          }
          chain.createMention(userId).run()
        }
      },
      typeSpokenWords: (spoken) => {
        if (editor && !editor.isDestroyed) typeSpokenWords(editor.view, spoken)
      },
      showOpenWords: (spoken) => {
        if (editor && !editor.isDestroyed) showOpenWords(editor.view, spoken)
      },
      replaceContent: (content: Content) => {
        if (!editor) return
        editor.commands.setContent(normalizeComposerQuotes(content) ?? '', true)
        window.requestAnimationFrame(() => {
          if (!editor.isDestroyed) {
            editor.chain().focus(getComposerFocusPosition(editor.state.doc)).run()
          }
        })
      }
    }))

    const previewContent = useMemo(() => {
      // Combine text with image URLs for preview
      let content = text.trim()
      if (images.length > 0) {
        const imageUrls = images.map((img) => img.url).join('\n')
        content = content ? `${content}\n${imageUrls}` : imageUrls
      }
      return content
    }, [text, images])

    useEffect(() => {
      if (!editor) {
        return
      }

      const timerId = window.setTimeout(
        () => {
          if (!editor.isDestroyed) {
            editor.chain().focus(getComposerFocusPosition(editor.state.doc)).run()
          }
        },
        isMobileComposer ? 80 : 40
      )

      return () => window.clearTimeout(timerId)
    }, [editor, isMobileComposer])

    if (!editor) {
      return null
    }

    if (isPreviewing) {
      return (
        <div
          className="w-preview"
          onClick={() => {
            onLeavePreview?.()
            editor.commands.focus()
          }}
        >
          <Preview content={previewContent} images={images} />
        </div>
      )
    }

    return (
      <>
        <EditorContent className="tiptap" editor={editor} />
        {onRemoveImage && (
          <ImagePreview images={images} onRemove={onRemoveImage}>
            {(typed.photos.length > 0 || typed.link) && (
              <>
                {typed.photos.map((url) => (
                  <figure key={url}>
                    <img src={url} alt="" loading="lazy" />
                  </figure>
                ))}
                {typed.link && <TypedLink url={typed.link} />}
              </>
            )}
          </ImagePreview>
        )}
      </>
    )
  }
)
PostTextarea.displayName = 'PostTextarea'
export default PostTextarea
