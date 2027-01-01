import type { TVoiceTyping } from '@/hooks/useVoiceTyping'
import { useTranslation } from 'react-i18next'

const BARS = [0.45, 0.8, 1, 0.7, 0.4]

/** What the microphone is doing, in one line. */
export default function VoiceLine({ voice }: { voice: TVoiceTyping }) {
  const { t } = useTranslation()
  if (!voice.isActive) return null

  return (
    <div className="q-voice">
      {voice.phase === 'listening' && (
        <span className="q-voice-level" aria-hidden>
          {BARS.map((share, i) => (
            <i key={i} style={{ transform: `scaleY(${0.16 + 0.84 * share * voice.level})` }} />
          ))}
        </span>
      )}
      <span role="status">
        {voice.progress !== null
          ? t('Start talking, voice is getting ready', {
              defaultValue: 'Start talking, voice is getting ready'
            })
          : voice.phase === 'finishing'
            ? t('Writing the last words', { defaultValue: 'Writing the last words' })
            : t('Listening, only on this device', {
                defaultValue: 'Listening, only on this device'
              })}
      </span>
      {voice.progress !== null && (
        <span className="tabular-nums">{Math.round(voice.progress * 100)}%</span>
      )}
    </div>
  )
}
