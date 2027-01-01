import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer'
import { toNote } from '@/lib/link'
import { notePreviewPath } from '@/lib/note-preview'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import '@/styles/share.css'
import { IconChainLink1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconChainLink1'
import { IconShareOs } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconShareOs'
import { type Event } from 'nostr-tools'
import { CSSProperties, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

export default function ShareNoteDialog({
  event,
  open,
  onOpenChange
}: {
  event: Event
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const [copied, setCopied] = useState(false)
  const shareUrl = useMemo(() => new URL(toNote(event), window.location.origin).toString(), [event])

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      toast.success(t('Link copied', { defaultValue: 'Link copied' }))
      window.setTimeout(() => setCopied(false), 1800)
    } catch (error) {
      console.error('Failed to copy share link:', error)
      toast.error(t('Failed to copy'))
    }
  }

  const share = async () => {
    if (!navigator.share) {
      await copyLink()
      return
    }

    try {
      await navigator.share({ title: t('Halo note'), url: shareUrl })
    } catch (error) {
      if ((error as DOMException).name !== 'AbortError') {
        console.error('Failed to share note:', error)
        toast.error(t('Failed to share', { defaultValue: 'Failed to share' }))
      }
    }
  }

  const content = (
    <div className="n-share">
      <h2 className="q-title-sm">{t('Share note', { defaultValue: 'Share note' })}</h2>
      {open && <NotePreview key={shareUrl} shareUrl={shareUrl} />}
      <button
        type="button"
        className="n-link"
        data-copied={copied}
        aria-label={t('Copy link')}
        onClick={() => void copyLink()}
      >
        <IconChainLink1 />
        <span dir="ltr">{shareUrl.replace(/^https?:\/\//, '')}</span>
        <b>{copied ? t('Copied!') : t('Copy link')}</b>
      </button>
      {!!navigator.share && (
        <button type="button" className="n-send" onClick={() => void share()}>
          <IconShareOs />
          {t('Send it with another app', { defaultValue: 'Send it with another app' })}
        </button>
      )}
    </div>
  )

  if (isSmallScreen) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent>
          <DrawerTitle className="sr-only">
            {t('Share note', { defaultValue: 'Share note' })}
          </DrawerTitle>
          {content}
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent withoutClose className="max-w-xl p-0">
        <DialogTitle className="sr-only">
          {t('Share note', { defaultValue: 'Share note' })}
        </DialogTitle>
        {content}
      </DialogContent>
    </Dialog>
  )
}

/** The picture other apps show for this link. Without it the link works just as well. */
function NotePreview({ shareUrl }: { shareUrl: string }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading')
  const reference = new URL(shareUrl).pathname.split('/').pop() ?? ''

  if (status === 'error') return null

  return (
    <div className="n-preview" data-status={status}>
      {status === 'loading' && (
        <div
          role="status"
          aria-label={t('Generating preview…', { defaultValue: 'Generating preview…' })}
        >
          {[0, 1, 2, 3].map((i) => (
            <i key={i} style={{ '--i': i } as CSSProperties} />
          ))}
        </div>
      )}
      <img
        src={notePreviewPath(decodeURIComponent(reference))}
        alt={t('Note preview', { defaultValue: 'Note preview' })}
        width={1200}
        height={630}
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('error')}
      />
    </div>
  )
}
