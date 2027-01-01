import { useTranslation } from 'react-i18next'

export default function MutedNote({ show }: { show: () => void }) {
  const { t } = useTranslation()

  return (
    <p className="qn-to">
      {t('This user has been muted')}.{' '}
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
