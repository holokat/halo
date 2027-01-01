import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger
} from '@/components/ui/drawer'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { TLocalPostDraft } from '@/types'
import { IconLayersTwo } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconLayersTwo'
import { IconChart3 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconChart3'
import { IconTrashCan } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconTrashCan'
import dayjs from 'dayjs'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

/** The notes you put away, one press from where you write. */
export default function DraftsButton({
  drafts,
  activeDraftId,
  onSelect,
  onDelete
}: {
  drafts: TLocalPostDraft[]
  activeDraftId: string | null
  onSelect: (draft: TLocalPostDraft) => void
  onDelete: (draftId: string) => void
}) {
  const { t, i18n } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const [open, setOpen] = useState(false)
  const waiting = drafts.filter(({ id }) => id !== activeDraftId)
  if (!waiting.length) return null

  const label = t('Drafts', { defaultValue: 'Drafts' })
  const button = (
    <button
      type="button"
      className="q-tool w-drafts-button"
      title={label}
      aria-label={`${label} (${waiting.length})`}
    >
      <IconLayersTwo />
      <b>{waiting.length}</b>
    </button>
  )

  const when = (timestamp: number) =>
    new Intl.DateTimeFormat(
      i18n.language,
      dayjs().isSame(timestamp, 'day')
        ? { timeStyle: 'short' }
        : { weekday: 'short', day: 'numeric', month: 'short' }
    ).format(timestamp)

  const list = (
    <div className="w-drafts">
      {waiting.map((draft) => (
        <div key={draft.id} className="w-draft">
          <button
            type="button"
            onClick={() => {
              onSelect(draft)
              setOpen(false)
            }}
          >
            {draft.images[0] ? (
              <img src={draft.images[0].url} alt="" loading="lazy" />
            ) : (
              draft.isPoll && <IconChart3 />
            )}
            <span>
              <span>
                {draft.previewText.trim() ||
                  (draft.isPoll
                    ? t('Poll draft', { defaultValue: 'Poll draft' })
                    : t('{{count}} images', {
                        count: draft.images.length,
                        defaultValue: '{{count}} images'
                      }))}
              </span>
              <time>{when(draft.updatedAt)}</time>
            </span>
          </button>
          <button
            type="button"
            onClick={() => onDelete(draft.id)}
            aria-label={t('Delete')}
            title={t('Delete')}
          >
            <IconTrashCan />
          </button>
        </div>
      ))}
    </div>
  )

  if (isSmallScreen) {
    return (
      <Drawer open={open} onOpenChange={setOpen} shouldScaleBackground={false}>
        <DrawerTrigger asChild>{button}</DrawerTrigger>
        <DrawerContent className="max-h-[80dvh]" aria-describedby={undefined}>
          <DrawerTitle className="q-title-sm px-6">{label}</DrawerTitle>
          <DrawerDescription className="sr-only">{label}</DrawerDescription>
          <div className="overflow-y-auto px-3 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-2">
            {list}
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{button}</PopoverTrigger>
      <PopoverContent align="end" side="top" sideOffset={10} className="w-pop w-[380px] p-3">
        <div className="q-title-sm px-3 pb-2 pt-2">{label}</div>
        {list}
      </PopoverContent>
    </Popover>
  )
}
