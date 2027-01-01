import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import Username from '../Username'

interface ShareListDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  listId: string
  ownerPubkey: string
  title: string
  description?: string
  image?: string
  memberCount: number
}

export default function ShareListDialog({
  open,
  onOpenChange,
  listId,
  ownerPubkey,
  title,
  description,
  image,
  memberCount
}: ShareListDialogProps) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const [copied, setCopied] = useState(false)

  const shareUrl = `${window.location.origin}/lists/${ownerPubkey}:${listId}?preview=1`

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      toast.success(t('Link copied to clipboard'))
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error('Failed to copy link:', error)
      toast.error(t('Failed to copy link'))
    }
  }

  const content = (
    <div>
      {image && <img src={image} alt="" className="mb-5 h-40 w-full rounded-lg object-cover" />}
      <p className="q-title-sm">{title}</p>
      <p className="mt-1 text-muted-foreground">
        {t('{{count}} people', {
          count: memberCount,
          defaultValue_one: '{{count}} person',
          defaultValue: '{{count}} people'
        })}{' '}
        {t('by', { defaultValue: 'by' })} <Username userId={ownerPubkey} className="inline" />
      </p>
      {description && <p className="mt-3 line-clamp-3">{description}</p>}
      <div className="mt-6 flex items-center gap-3">
        <Input
          value={shareUrl}
          readOnly
          aria-label={t('Share this link')}
          onFocus={(e) => e.currentTarget.select()}
        />
        <button type="button" className="q-act" onClick={handleCopyLink}>
          {copied ? t('Copied!') : t('Copy')}
        </button>
      </div>
    </div>
  )

  if (isSmallScreen) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent className="px-6 pb-8">
          <DrawerHeader>
            <DrawerTitle>{t('Share List')}</DrawerTitle>
          </DrawerHeader>
          {content}
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('Share List')}</DialogTitle>
          <DialogDescription>
            {t('Share this list with others. They can view and follow all members.')}
          </DialogDescription>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  )
}
