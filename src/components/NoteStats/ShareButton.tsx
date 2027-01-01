import ShareNoteDialog from '@/components/ShareNoteDialog'
import { IconShareOs } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconShareOs'
import { Event } from 'nostr-tools'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function ShareButton({ event }: { event: Event }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [wasOpened, setWasOpened] = useState(false)

  return (
    <>
      <button
        type="button"
        data-quiet="true"
        data-act="share"
        title={t('Share', { defaultValue: 'Share' })}
        aria-label={t('Share', { defaultValue: 'Share' })}
        onClick={(e) => {
          e.stopPropagation()
          setWasOpened(true)
          setOpen(true)
        }}
        aria-haspopup="dialog"
      >
        <IconShareOs />
      </button>
      {wasOpened && <ShareNoteDialog event={event} open={open} onOpenChange={setOpen} />}
    </>
  )
}
