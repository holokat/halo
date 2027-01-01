import { KeptMap } from '@/lib/kept-map'
import ImagePreview from '@/components/PostEditor/ImagePreview'
import { UploadProgressList } from '@/components/PostEditor/post-content/shared'
import WriteTools from '@/components/WriteTools'
import VoiceLine from '@/components/WriteTools/VoiceLine'
import { useAttachments } from '@/hooks/useAttachments'
import { useFileDrop } from '@/hooks/useFileDrop'
import { usePublishReply } from '@/hooks/usePublishReply'
import { useVoiceTyping } from '@/hooks/useVoiceTyping'
import { isCalm } from '@/lib/joy'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import type { ImageAttachment } from '@/services/post-editor-cache.service'
import { afterText, type TSpoken } from '@/services/voice/words'
import { Event } from 'nostr-tools'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

type TDraft = { text: string; images: ImageAttachment[] }

const drafts = new KeptMap<TDraft>('replies')

/** Answer a note without leaving it. Enter sends. Photos, GIFs and speech work here too. */
export default function MarginWrite({
  event,
  quote,
  onDone
}: {
  event: Event
  quote?: string
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const publishReply = usePublishReply(event)
  const [text, setText] = useState(() => drafts.get(event.id)?.text ?? '')
  const [images, setImages] = useState(() => drafts.get(event.id)?.images ?? [])
  const [openWords, setOpenWords] = useState('')
  const [sendAfterVoice, setSendAfterVoice] = useState(false)
  const [sending, setSending] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const { uploads, addFiles } = useAttachments((attachment) =>
    setImages((current) => [...current, attachment])
  )
  const isDraggingFiles = useFileDrop(addFiles)
  const voice = useVoiceTyping({
    onWords: (spoken: TSpoken) =>
      setText((current) => {
        const at = input.current?.selectionEnd ?? current.length
        const words = afterText(current.slice(0, at), spoken)
        // The field is redrawn with the new words; then the cursor goes after them.
        requestAnimationFrame(() =>
          input.current?.setSelectionRange(at + words.length, at + words.length)
        )
        return current.slice(0, at) + words + current.slice(at)
      }),
    onOpenWords: ({ text }) => setOpenWords(text)
  })
  const canSend = (!!text.trim() || images.length > 0) && !uploads.length && !sending

  useLayoutEffect(() => {
    const el = input.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
    if (text || images.length) drafts.set(event.id, { text, images })
    else drafts.delete(event.id)
  }, [text, images, event.id])

  useLayoutEffect(() => {
    input.current?.focus({ preventScroll: true })
    form.current?.scrollIntoView({ block: 'nearest', behavior: isCalm() ? 'auto' : 'smooth' })
  }, [quote])

  const withQuote = () => (quote ? `> ${quote}\n\n${text.trim()}` : text.trim())

  const send = async () => {
    if (voice.isActive) {
      setSendAfterVoice(true)
      voice.stop()
      return
    }
    if (!canSend) return
    setSending(true)
    const draft = { text, images }
    const sent = await publishReply(withQuote(), images, () => {
      // It could not be posted after all: keep the words for the next try.
      if (!drafts.has(event.id)) drafts.set(event.id, draft)
    })
    setSending(false)
    if (!sent) return
    drafts.delete(event.id)
    onDone()
  }

  // As the reply grows, its buttons stay above the bar at the bottom of a phone.
  useEffect(() => {
    if (isSmallScreen) form.current?.scrollIntoView({ block: 'nearest' })
  }, [isSmallScreen, text, openWords, images.length, uploads.length, voice.isActive])

  // Sending while speaking waits for the last words.
  useEffect(() => {
    if (!sendAfterVoice || voice.isActive) return
    setSendAfterVoice(false)
    void send()
  }, [sendAfterVoice, voice.isActive])

  return (
    <form
      ref={form}
      className="qm-write"
      onClick={(e) => e.stopPropagation()}
      onSubmit={(e) => {
        e.preventDefault()
        void send()
      }}
    >
      {quote && <blockquote className="qm-q">{quote}</blockquote>}
      <textarea
        ref={input}
        rows={1}
        value={text}
        disabled={sending}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('Write a reply', { defaultValue: 'Write a reply' })}
        aria-label={t('Write a reply', { defaultValue: 'Write a reply' })}
        onPaste={(e) => {
          const files = Array.from(e.clipboardData.files)
          if (!files.length || e.clipboardData.types.includes('text/rtf')) return
          e.preventDefault()
          addFiles(files)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            onDone()
          }
          if (e.key !== 'Enter' || e.shiftKey || isSmallScreen || e.nativeEvent.isComposing) return
          e.preventDefault()
          void send()
        }}
      />
      {openWords && <p className="q-open-words qm-open">{openWords}</p>}
      <ImagePreview
        images={images}
        onRemove={(index) => setImages((current) => current.filter((_, i) => i !== index))}
      />
      <UploadProgressList uploads={uploads} t={t} />
      <VoiceLine voice={voice} />
      <div className="q-row">
        <button
          type="submit"
          className="q-w"
          data-on="true"
          disabled={!canSend && voice.phase !== 'listening'}
        >
          {t('Reply')}
        </button>
        <button type="button" className="q-w" onClick={onDone}>
          {t('Cancel')}
        </button>
        <WriteTools
          onFiles={addFiles}
          onGif={(attachment) => setImages((current) => [...current, attachment])}
          voice={voice}
          disabled={sending}
        />
      </div>
      {isDraggingFiles && (
        <div className="q-drop" aria-hidden>
          {t('Drop to attach', { defaultValue: 'Drop to attach' })}
        </div>
      )}
    </form>
  )
}
