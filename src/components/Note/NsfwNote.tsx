import { useTranslation } from 'react-i18next'

export default function NsfwNote({ show }: { show: () => void }) {
  const { t } = useTranslation()

  return (
    <p className="qn-to">
      {t('Marked as sensitive', { defaultValue: 'Marked as sensitive' })}.{' '}
      <button
        type="button"
        className="q-word"
        onClick={(e) => {
          e.stopPropagation()
          show()
        }}
      >
        {t('Show', { defaultValue: 'Show' })}
      </button>
    </p>
  )
}
