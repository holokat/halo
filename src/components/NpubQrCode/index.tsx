import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerTrigger } from '@/components/ui/drawer'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { nip19 } from 'nostr-tools'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import PubkeyCopy from '../PubkeyCopy'
import QrCode from '../QrCode'
import Username from '../Username'

interface NpubQrCodeProps {
  pubkey: string
  variant?: 'small' | 'button' | 'dialog'
  open?: boolean
  setOpen?: (open: boolean) => void
}

export default function NpubQrCode({ pubkey, variant = 'small', open, setOpen }: NpubQrCodeProps) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const npub = useMemo(() => (pubkey ? nip19.npubEncode(pubkey) : ''), [pubkey])
  if (!npub) return null

  const trigger = <span className="q-w">{t('QR code', { defaultValue: 'QR code' })}</span>

  const content = (
    <div className="flex w-full flex-col items-center gap-5 p-8">
      <Username userId={pubkey} className="q-title-sm max-w-full truncate" />
      <QrCode size={256} value={`nostr:${npub}`} />
      <PubkeyCopy pubkey={pubkey} />
    </div>
  )

  // Controlled dialog variant (for programmatic control)
  if (variant === 'dialog' && open !== undefined && setOpen) {
    if (isSmallScreen) {
      return (
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent label={t('QR code')}>{content}</DrawerContent>
        </Drawer>
      )
    }
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          label={t('QR code')}
          className="max-w-sm p-0 m-0"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          {content}
        </DialogContent>
      </Dialog>
    )
  }

  // Original uncontrolled variants with trigger
  if (isSmallScreen) {
    return (
      <Drawer>
        <DrawerTrigger>{trigger}</DrawerTrigger>
        <DrawerContent label={t('QR code')}>{content}</DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog>
      <DialogTrigger>{trigger}</DialogTrigger>
      <DialogContent
        label={t('QR code')}
        className="max-w-sm p-0 m-0"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {content}
      </DialogContent>
    </Dialog>
  )
}
