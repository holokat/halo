import GifPicker from '@/components/GifPicker'
import { ATTACHABLE } from '@/hooks/useAttachments'
import type { TVoiceTyping } from '@/hooks/useVoiceTyping'
import type { ImageAttachment } from '@/services/post-editor-cache.service'
import { IconGif } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconGif'
import { IconMicrophone } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconMicrophone'
import { IconPaperclip1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPaperclip1'
import { IconStop } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconStop'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

/** Attach, GIF and voice: the same three wherever something is written. */
export default function WriteTools({
  onFiles,
  onGif,
  voice,
  disabled,
  children
}: {
  onFiles: (files: File[]) => void
  onGif: (attachment: ImageAttachment) => void
  voice: TVoiceTyping
  disabled?: boolean
  children?: React.ReactNode
}) {
  const { t } = useTranslation()
  const input = useRef<HTMLInputElement>(null)
  const attach = t('Attach photos or videos', { defaultValue: 'Attach photos or videos' })
  const addGif = t('Add a GIF', { defaultValue: 'Add a GIF' })
  const speak =
    voice.phase === 'listening'
      ? t('Stop listening', { defaultValue: 'Stop listening' })
      : t('Speak your note', { defaultValue: 'Speak your note' })

  return (
    <div className="q-write-tools">
      <button
        type="button"
        className="q-tool"
        title={attach}
        aria-label={attach}
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        <IconPaperclip1 />
      </button>
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept={ATTACHABLE}
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []))
          // So that the same file can be picked again.
          e.target.value = ''
        }}
      />
      <GifPicker onGifSelect={onGif}>
        <button
          type="button"
          className="q-tool"
          title={addGif}
          aria-label={addGif}
          disabled={disabled}
        >
          <IconGif />
        </button>
      </GifPicker>
      {children}
      {voice.isSupported && (
        <button
          type="button"
          className="q-tool"
          data-on={voice.isActive}
          title={speak}
          aria-label={speak}
          aria-pressed={voice.phase === 'listening'}
          disabled={disabled || voice.phase === 'finishing'}
          // Keep the cursor where the words should go.
          onMouseDown={(e) => e.preventDefault()}
          onClick={voice.isActive ? voice.stop : voice.start}
        >
          {voice.phase === 'listening' ? <IconStop /> : <IconMicrophone />}
        </button>
      )}
    </div>
  )
}
