import type { TNoteTranslation } from '@/hooks/useNoteTranslation'
import '@/styles/translated.css'
import { IconTranslate } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconTranslate'
import { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

const megabytes = (bytes: number) => Math.max(1, Math.round(bytes / 1_000_000))

/** Says that a note was translated, with the way back to what its author wrote. */
export default function Translated({ translation }: { translation: TNoteTranslation }) {
  const { t } = useTranslation()
  const { language, status, progress, size, isShowingOriginal, mustAsk } = translation

  const action = (label: string, run: () => void) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        run()
      }}
    >
      {label}
    </button>
  )

  if (status === 'done') {
    return (
      <div className="q-tr">
        <IconTranslate aria-hidden />
        {isShowingOriginal ? (
          <>
            {action(t('See translation', { defaultValue: 'See translation' }), translation.toggle)}
            {action(
              t('Don’t translate {{language}}', {
                language,
                defaultValue: 'Don’t translate {{language}}'
              }),
              translation.leaveLanguage
            )}
          </>
        ) : (
          <>
            <span>
              {t('Translated from {{language}}', {
                language,
                defaultValue: 'Translated from {{language}}'
              })}
            </span>
            {action(t('See original', { defaultValue: 'See original' }), translation.toggle)}
          </>
        )}
      </div>
    )
  }

  if (status === 'loading') {
    return (
      <div className="q-tr" role="status">
        <svg
          className="q-tr-ring"
          viewBox="0 0 24 24"
          style={{ '--done': progress } as CSSProperties}
          aria-hidden
        >
          <circle cx={12} cy={12} r={9} />
          <circle cx={12} cy={12} r={9} pathLength={1} />
        </svg>
        <span>
          {progress < 1
            ? t('Getting {{language}}, {{size}} MB, just this once', {
                language,
                size: megabytes(size),
                defaultValue: 'Getting {{language}}, {{size}} MB, just this once'
              })
            : t('Translating', { defaultValue: 'Translating' })}
        </span>
      </div>
    )
  }

  if (status === 'failed') {
    return (
      <div className="q-tr">
        <IconTranslate aria-hidden />
        <span>
          {t('{{language}} didn’t arrive', {
            language,
            defaultValue: '{{language}} didn’t arrive'
          })}
        </span>
        {action(t('Try again', { defaultValue: 'Try again' }), translation.retry)}
      </div>
    )
  }

  if (status === 'missing' && mustAsk) {
    return (
      <div className="q-tr">
        <IconTranslate aria-hidden />
        {action(
          t('Translate from {{language}}, {{size}} MB', {
            language,
            size: megabytes(size),
            defaultValue: 'Translate from {{language}}, {{size}} MB'
          }),
          translation.start
        )}
      </div>
    )
  }

  return null
}
