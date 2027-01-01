import { IconClock } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconClock'
import Note from '@/components/Note'
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from '@/components/ui/drawer'
import { ScrollArea } from '@/components/ui/scroll-area'
import { ImageAttachment } from '@/services/post-editor-cache.service'
import type { TUpload } from '@/hooks/useAttachments'
import { TPollCreateData } from '@/types'
import { Dispatch, SetStateAction } from 'react'
import { Event } from 'nostr-tools'
import PollEditor from '../PollEditor'

type TTranslate = (key: string, options?: Record<string, unknown>) => string

export function ParentEventPreview({ parentEvent }: { parentEvent?: Event }) {
  if (!parentEvent) {
    return null
  }

  return (
    <ScrollArea className="flex max-h-48 max-w-full flex-col overflow-x-hidden overflow-y-auto">
      <div className="pointer-events-none min-w-0 max-w-full overflow-x-hidden">
        <Note
          className="min-w-0 max-w-full overflow-x-hidden"
          size="small"
          event={parentEvent}
          hideParentNotePreview
          filterMutedNotes={false}
        />
      </div>
    </ScrollArea>
  )
}

export function UploadProgressList({ t, uploads }: { t: TTranslate; uploads: TUpload[] }) {
  if (uploads.length === 0) {
    return null
  }

  return (
    <>
      {uploads.map(({ file, progress, cancel }, index) => (
        <div key={`${file.name}-${index}`} className="mt-2 flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <div className="mb-1 truncate text-muted-foreground">
              {file.name ?? t('Uploading...')}
            </div>
            <div className="h-0.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-foreground transition-[width] duration-200 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
          <button type="button" onClick={cancel} className="q-w">
            {t('Cancel')}
          </button>
        </div>
      ))}
    </>
  )
}

export function ScheduledBanner({
  formatScheduledDateTime,
  onClear,
  scheduledFor,
  t
}: {
  formatScheduledDateTime: (timestamp: number) => string
  onClear: () => void
  scheduledFor: number | null
  t: TTranslate
}) {
  if (!scheduledFor) {
    return null
  }

  return (
    <div className="q-write-line">
      <span className="flex min-w-0 items-center gap-2.5">
        <IconClock className="size-5 shrink-0 text-primary" />
        <span className="truncate">
          {t('Goes out {{time}}', {
            time: formatScheduledDateTime(scheduledFor),
            defaultValue: 'Goes out {{time}}'
          })}
        </span>
      </span>
      <button type="button" className="q-w" onClick={onClear}>
        {t('Send now instead', { defaultValue: 'Send now instead' })}
      </button>
    </div>
  )
}

export function PrivateKeyWarningBanner({
  hasDetectedPrivateKey,
  t
}: {
  hasDetectedPrivateKey: boolean
  t: TTranslate
}) {
  if (!hasDetectedPrivateKey) {
    return null
  }

  return (
    <div className="text-destructive" role="alert">
      <p className="font-medium">
        {t('Private key detected. Posting is blocked for your safety.', {
          defaultValue: 'Private key detected. Posting is blocked for your safety.'
        })}
      </p>
      <p className="mt-1">
        {t('Remove any nsec value from this note, then post again.', {
          defaultValue: 'Remove any nsec value from this note, then post again.'
        })}
      </p>
    </div>
  )
}

export function PollEditorDrawer({
  onOpenChange,
  pollCreateData,
  pollEditorOpen,
  setIsPoll,
  setPollCreateData,
  t
}: {
  onOpenChange: (nextOpen: boolean) => void
  pollCreateData: TPollCreateData
  pollEditorOpen: boolean
  setIsPoll: Dispatch<SetStateAction<boolean>>
  setPollCreateData: Dispatch<SetStateAction<TPollCreateData>>
  t: TTranslate
}) {
  return (
    <Drawer open={pollEditorOpen} onOpenChange={onOpenChange} shouldScaleBackground={false}>
      <DrawerContent className="max-h-[85dvh] bg-background">
        <DrawerTitle className="px-4">{t('Create Poll')}</DrawerTitle>
        <DrawerDescription className="sr-only">
          {t('Configure poll options and end date')}
        </DrawerDescription>
        <div className="space-y-3 overflow-y-auto px-4 pb-[max(env(safe-area-inset-bottom),1rem)] pt-1">
          <PollEditor
            pollCreateData={pollCreateData}
            setPollCreateData={setPollCreateData}
            setIsPoll={setIsPoll}
            onRemovePoll={() => onOpenChange(false)}
          />
        </div>
      </DrawerContent>
    </Drawer>
  )
}
