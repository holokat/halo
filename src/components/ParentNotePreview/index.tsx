import { useFetchEvent } from '@/hooks'
import { cn } from '@/lib/utils'
import { useTranslation } from 'react-i18next'
import ContentPreview from '../ContentPreview'
import { SimpleUsername } from '../Username'

/** Says who a note is answering, and what they said. */
export default function ParentNotePreview({
  eventId,
  className,
  onClick,
  brief = false
}: {
  eventId: string
  className?: string
  onClick?: React.MouseEventHandler<HTMLElement> | undefined
  /** Only the name, for replies already sitting under the note they answer. */
  brief?: boolean
}) {
  const { t } = useTranslation()
  const { event, isFetching } = useFetchEvent(eventId)

  if (brief) {
    return event ? (
      <button
        type="button"
        className={cn('truncate hover:text-foreground', className)}
        onClick={onClick}
      >
        {t('to', { defaultValue: 'to' })}{' '}
        <SimpleUsername userId={event.pubkey} className="inline" />
      </button>
    ) : null
  }

  if (!event) {
    return (
      <div className={cn('qn-to', className)}>
        {isFetching
          ? t('Replying to a note', { defaultValue: 'Replying to a note' })
          : t('Replying to a note that can’t be found', {
              defaultValue: 'Replying to a note that can’t be found'
            })}
      </div>
    )
  }

  return (
    <div className={cn('qn-to', className)} data-open="true" onClick={onClick}>
      {t('Replying to', { defaultValue: 'Replying to' })}{' '}
      <SimpleUsername userId={event.pubkey} className="inline" />
      {': '}
      <ContentPreview className="inline" event={event} />
    </div>
  )
}
