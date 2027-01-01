import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { useUserTrust } from '@/providers/UserTrustProvider'
import { useTranslation } from 'react-i18next'

export default function HideUntrustedContentButton({
  type
}: {
  type: 'interactions' | 'notifications'
}) {
  const { t } = useTranslation()
  const {
    hideUntrustedInteractions,
    hideUntrustedNotifications,
    updateHideUntrustedInteractions,
    updateHideUntrustedNotifications
  } = useUserTrust()

  const enabled = type === 'interactions' ? hideUntrustedInteractions : hideUntrustedNotifications

  const updateEnabled =
    type === 'interactions' ? updateHideUntrustedInteractions : updateHideUntrustedNotifications

  const contentLabel = type === 'notifications' ? t('notifications') : t('activity')
  const title =
    type === 'notifications' ? t('Notification trust filter') : t('Activity trust filter')
  const toggleLabel =
    type === 'notifications' ? t('Hide untrusted notifications') : t('Hide untrusted activity')
  const description = t(
    'This hides {{content}} from people outside your network. Trusted people are people you follow and people they follow.',
    { content: contentLabel }
  )

  return (
    <Popover>
      <PopoverTrigger className="q-w" data-on={enabled}>
        {enabled
          ? t('People you trust', { defaultValue: 'People you trust' })
          : t('Everyone', { defaultValue: 'Everyone' })}
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-3">
        <div className="space-y-1.5">
          <h4 className="font-semibold">{title}</h4>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <div className="flex items-center justify-between gap-3">
          <p className="text-[15px]">{toggleLabel}</p>
          <Switch checked={enabled} onCheckedChange={updateEnabled} />
        </div>
      </PopoverContent>
    </Popover>
  )
}
