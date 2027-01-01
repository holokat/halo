import { useTranslation } from 'react-i18next'
import Username from '../Username'

export default function RepostDescription({ reposter }: { reposter?: string | null }) {
  const { t } = useTranslation()
  if (!reposter) return null

  return (
    <span className="flex min-w-0 gap-1 truncate">
      <span className="shrink-0">{t('reposted by', { defaultValue: 'reposted by' })}</span>
      <Username userId={reposter} className="truncate hover:text-foreground" />
    </span>
  )
}
