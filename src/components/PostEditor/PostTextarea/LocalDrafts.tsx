import { TLocalPostDraft } from '@/types'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

export default function LocalDrafts({
  drafts,
  activeDraftId,
  onSelectDraft,
  onDeleteDraft
}: {
  drafts: TLocalPostDraft[]
  activeDraftId?: string | null
  onSelectDraft: (draft: TLocalPostDraft) => void
  onDeleteDraft: (draftId: string) => void
}) {
  const { t } = useTranslation()
  const dateTimeFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short'
      }),
    []
  )

  if (drafts.length === 0) {
    return (
      <p className="py-6 text-muted-foreground">
        {t('Close a note before posting and it will appear here.', {
          defaultValue: 'Close a note before posting and it will appear here.'
        })}
      </p>
    )
  }

  return (
    <div className="max-h-[50vh] overflow-y-auto">
      {drafts.map((draft) => {
        const summary =
          draft.previewText.trim() ||
          (draft.isPoll
            ? t('Poll draft', { defaultValue: 'Poll draft' })
            : draft.images.length > 0
              ? t('Media draft', { defaultValue: 'Media draft' })
              : t('Untitled draft', { defaultValue: 'Untitled draft' }))

        return (
          <div key={draft.id} className="py-3">
            <button
              type="button"
              className="qr line-clamp-3 w-full whitespace-pre-wrap break-words text-start"
              onClick={() => onSelectDraft(draft)}
            >
              {summary}
            </button>
            <div className="q-row mt-0">
              <span>{dateTimeFormatter.format(draft.updatedAt)}</span>
              {draft.images.length > 0 && (
                <span>
                  {t('{{count}} images', {
                    count: draft.images.length,
                    defaultValue: '{{count}} images'
                  })}
                </span>
              )}
              {activeDraftId === draft.id ? (
                <span className="text-foreground">
                  {t('Open now', { defaultValue: 'Open now' })}
                </span>
              ) : (
                <button type="button" className="q-word" onClick={() => onSelectDraft(draft)}>
                  {t('Continue')}
                </button>
              )}
              <button type="button" className="q-w" onClick={() => onDeleteDraft(draft.id)}>
                {t('Delete')}
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
