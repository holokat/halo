import { canUseVoice, startVoice } from '@/services/voice'
import type { TSpoken } from '@/services/voice/words'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

const SILENCE: TSpoken = { text: '', joined: false }

/** Speak instead of type. The words are made on this device; no sound is sent anywhere. */
export function useVoiceTyping({
  onWords,
  onOpenWords
}: {
  onWords: (spoken: TSpoken) => void
  onOpenWords: (spoken: TSpoken) => void
}) {
  const { t, i18n } = useTranslation()
  const [phase, setPhase] = useState<'off' | 'listening' | 'finishing'>('off')
  /** How much of the speech model has arrived, or null once it is ready. */
  const [progress, setProgress] = useState<number | null>(null)
  const [level, setLevel] = useState(0)
  const session = useRef<ReturnType<typeof startVoice> | null>(null)
  const handlers = useRef({ onWords, onOpenWords })
  handlers.current = { onWords, onOpenWords }

  const reset = useCallback(() => {
    session.current = null
    handlers.current.onOpenWords(SILENCE)
    setPhase('off')
    setProgress(null)
    setLevel(0)
  }, [])

  const start = useCallback(() => {
    setPhase('listening')
    setProgress(null)
    session.current = startVoice(i18n.language, {
      onWords: (spoken) => handlers.current.onWords(spoken),
      onOpenWords: (spoken) => handlers.current.onOpenWords(spoken),
      onProgress: (value) => setProgress(Math.round(value * 100) / 100),
      onReady: () => setProgress(null),
      onLevel: (value) => setLevel(Math.round(value * 20) / 20),
      onDone: reset,
      onFailed: (reason) => {
        reset()
        toast.error(
          reason === 'blocked'
            ? t(
                'Halo can’t use the microphone. Allow it in your browser’s settings for this site.',
                {
                  defaultValue:
                    'Halo can’t use the microphone. Allow it in your browser’s settings for this site.'
                }
              )
            : reason === 'no-microphone'
              ? t('No working microphone was found.', {
                  defaultValue: 'No working microphone was found.'
                })
              : t('Voice typing couldn’t start. Check your connection and try again.', {
                  defaultValue: 'Voice typing couldn’t start. Check your connection and try again.'
                })
        )
      }
    })
  }, [i18n.language, reset, t])

  const stop = useCallback(() => {
    setPhase((current) => (current === 'listening' ? 'finishing' : current))
    setLevel(0)
    session.current?.stop()
  }, [])

  // Closing the editor must always switch the microphone off.
  useEffect(() => () => session.current?.cancel(), [])

  return {
    isSupported: canUseVoice(),
    phase,
    isActive: phase !== 'off',
    progress,
    level,
    start,
    stop
  }
}

export type TVoiceTyping = ReturnType<typeof useVoiceTyping>
