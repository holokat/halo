import { useTranslation } from 'react-i18next'

export default function NotFound() {
  const { t } = useTranslation()

  return (
    <div className="q-end" role="status">
      {t('There’s nothing here. It may have been deleted, or your relays don’t have it.', {
        defaultValue:
          'There’s nothing here. It may have been deleted, or your relays don’t have it.'
      })}
    </div>
  )
}
