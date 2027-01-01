import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { Dispatch } from 'react'
import { useTranslation } from 'react-i18next'
import AccountManager from '../AccountManager'

export default function LoginDialog({
  open,
  setOpen
}: {
  open: boolean
  setOpen: Dispatch<boolean>
}) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()

  if (isSmallScreen) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="max-h-[90vh]">
          <DrawerTitle className="sr-only">{t('Account Login')}</DrawerTitle>
          <div className="overflow-auto pt-3">
            <AccountManager withArt close={() => setOpen(false)} />
          </div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        style={{ borderRadius: 'var(--window-radius)' }}
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
        className="w-[min(880px,94vw)] max-w-none overflow-hidden p-0 outline-none"
      >
        <DialogTitle className="sr-only">{t('Account Login')}</DialogTitle>
        <AccountManager withArt close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}
