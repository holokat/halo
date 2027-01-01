import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from '@/components/ui/drawer'
import { CODY_PUBKEY } from '@/constants'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import Username from '../Username'

const KARNAGE_PUBKEY = '1bc70a0148b3f316da33fe3c89f23e3e71ac4ff998027ec712b905cd24f6a411'

export default function AboutInfoDialog({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const [open, setOpen] = useState(false)

  const content = (
    <>
      <h2 className="q-title-sm mb-3">{t('About Halo', { defaultValue: 'About Halo' })}</h2>
      <div className="space-y-4">
        <div className="leading-relaxed">
          {t(
            'Halo is a new type of social app that is powered by an open protocol called Nostr. This app is a fork of the Jumble client which was originally created by'
          )}{' '}
          <Username userId={CODY_PUBKEY} className="inline-block" showAt />.{' '}
          {t('The current build is maintained by')}{' '}
          <Username userId={KARNAGE_PUBKEY} className="inline-block" showAt />.
        </div>
        <div className="leading-relaxed">
          {t(
            'Because Halo is built on an open protocol, you can clone it for yourself and modify it any way you see fit. This is very easy to do in Shakespeare - an application for creating your own apps on the Nostr protocol. Shakespeare makes it easy to clone Halo with a single click and modify its features.'
          )}
        </div>
        <div className="q-row">
          <a
            href="https://github.com/karnagebitcoin/halo"
            target="_blank"
            rel="noreferrer"
            className="q-word"
          >
            {t('Source code')}
          </a>
          <a
            href="https://shakespeare.diy/clone?url=https%3A%2F%2Fgithub.com%2Fkarnagebitcoin%2Fhalo.git"
            target="_blank"
            rel="noreferrer"
            className="q-word"
          >
            {t('Clone Halo in Shakespeare')}
          </a>
        </div>
      </div>
    </>
  )

  if (isSmallScreen) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>{children}</DrawerTrigger>
        <DrawerContent>
          <DrawerTitle className="sr-only">{t('About')}</DrawerTitle>
          <div className="px-6 pb-10 pt-4">{content}</div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogTitle className="sr-only">{t('About')}</DialogTitle>
        {content}
      </DialogContent>
    </Dialog>
  )
}
