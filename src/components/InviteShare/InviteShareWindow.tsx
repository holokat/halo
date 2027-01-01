import { IconCheckmark1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCheckmark1'
import { IconChainLink1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconChainLink1'
import { IconEyeOpen } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconEyeOpen'
import { IconShareOs } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconShareOs'
import Poster from '@/components/HaloCode/Poster'
import InviteView from '@/components/InviteView'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer'
import { useFetchProfile } from '@/hooks'
import { useCopy } from '@/hooks/useCopy'
import { buildInviteUrl } from '@/lib/invite'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import '@/styles/login.css'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { TInviteShareProps } from '.'

export default function InviteShareWindow({ pubkey, open, setOpen }: TInviteShareProps) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const { profile } = useFetchProfile(pubkey)
  const { copied, copy } = useCopy()
  const [previewing, setPreviewing] = useState(false)
  const link = buildInviteUrl(pubkey, window.location.origin)
  if (!link) return null

  const title = t('Invite someone to Halo', { defaultValue: 'Invite someone to Halo' })
  const share = () =>
    navigator
      .share({
        title: t('{{name}} invited you to Halo', {
          name: profile?.username ?? t('Someone'),
          defaultValue: '{{name}} invited you to Halo'
        }),
        url: link
      })
      // Closing the share sheet counts as a refusal. There is nothing to say about it.
      .catch(() => undefined)

  const content = (
    <div className="l-login" data-art="true" data-invite="true">
      <Poster
        value={link}
        pubkey={pubkey}
        label={t('QR code of your invite link', { defaultValue: 'QR code of your invite link' })}
      />
      <div className="l-side">
        <div>
          <h2 className="l-title">{title}</h2>
          <p className="mt-3">
            {t('InviteShareAbout', {
              defaultValue:
                'They see your photo and name, make an account, and start out following you and the people you follow. Send them the link, or let them scan the code.'
            })}
          </p>
          <p className="l-link" dir="ltr">
            {link.replace(/^https?:\/\//, '')}
          </p>
          <div className="l-new">
            <button type="button" className="l-go" onClick={() => void copy(link)}>
              {copied ? <IconCheckmark1 size={20} /> : <IconChainLink1 size={20} />}
              <span aria-live="polite">
                {copied ? t('Copied!') : t('Copy link', { defaultValue: 'Copy link' })}
              </span>
            </button>
            {'share' in navigator && (
              <button type="button" className="l-small" onClick={() => void share()}>
                <IconShareOs size={19} />
                {t('Share', { defaultValue: 'Share' })}
              </button>
            )}
            <button type="button" className="l-small" onClick={() => setPreviewing(true)}>
              <IconEyeOpen size={19} />
              {t('See what they see', { defaultValue: 'See what they see' })}
            </button>
          </div>
        </div>
      </div>
    </div>
  )

  return (
    <>
      {isSmallScreen ? (
        <Drawer open={open} onOpenChange={setOpen}>
          <DrawerContent className="max-h-[92dvh]" aria-describedby={undefined}>
            <DrawerTitle className="sr-only">{title}</DrawerTitle>
            <div className="overflow-auto pt-3">{content}</div>
          </DrawerContent>
        </Drawer>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent
            style={{ borderRadius: 'var(--window-radius)' }}
            aria-describedby={undefined}
            className="w-[min(880px,94vw)] max-w-none overflow-hidden p-0 outline-none"
            onOpenAutoFocus={(e) => {
              e.preventDefault()
              ;(e.currentTarget as HTMLElement).focus()
            }}
          >
            <DialogTitle className="sr-only">{title}</DialogTitle>
            {content}
          </DialogContent>
        </Dialog>
      )}
      <InviteView inviterPubkey={pubkey} open={previewing} onClose={() => setPreviewing(false)} />
    </>
  )
}
