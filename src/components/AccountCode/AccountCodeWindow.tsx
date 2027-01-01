import { IconCheckmark1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCheckmark1'
import { IconSquareBehindSquare1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconSquareBehindSquare1'
import Poster from '@/components/HaloCode/Poster'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Drawer, DrawerContent } from '@/components/ui/drawer'
import { useFetchProfile } from '@/hooks'
import { useCopy } from '@/hooks/useCopy'
import { formatNpub, formatPubkey, pubkeyToNpub } from '@/lib/pubkey'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useTranslation } from 'react-i18next'
import type { TAccountCodeProps } from '.'

export default function AccountCodeWindow({ pubkey, open, setOpen }: TAccountCodeProps) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const { profile } = useFetchProfile(pubkey)
  const { copied, copy } = useCopy()
  const npub = pubkeyToNpub(pubkey)
  if (!npub) return null

  const label = t('QR code')
  const poster = (
    <Poster
      className="h-account"
      value={`nostr:${npub}`}
      pubkey={pubkey}
      label={label}
      above={<h2 dir="auto">{profile?.username ?? formatPubkey(pubkey)}</h2>}
      below={
        <button type="button" className="h-id" onClick={() => void copy(npub)}>
          <span aria-live="polite">
            {copied
              ? t('Account ID copied', { defaultValue: 'Account ID copied' })
              : t('Copy Account ID', { defaultValue: 'Copy Account ID' })}
            <span>{formatNpub(npub, 24)}</span>
          </span>
          {copied ? <IconCheckmark1 size={22} /> : <IconSquareBehindSquare1 size={22} />}
        </button>
      }
    />
  )

  if (isSmallScreen) {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent label={label}>
          <div className="overflow-auto">{poster}</div>
        </DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        label={label}
        style={{ borderRadius: 'var(--window-radius)' }}
        className="h-window w-[min(420px,94vw)] max-w-none max-h-[94vh] overflow-auto p-0 outline-none"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
      >
        {poster}
      </DialogContent>
    </Dialog>
  )
}
