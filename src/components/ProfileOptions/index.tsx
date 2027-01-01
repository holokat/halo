import { IconDotGrid1x3Horizontal } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconDotGrid1x3Horizontal'
import { IconBell } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBell'
import { IconBellOff } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBellOff'
import { IconQrCode } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconQrCode'
import { IconSquareBehindSquare1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconSquareBehindSquare1'
import AccountCode from '@/components/AccountCode'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import useDeferredAction from '@/hooks/useDeferredAction'
import { pubkeyToNpub } from '@/lib/pubkey'
import { useMuteList } from '@/providers/MuteListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

export default function ProfileOptions({ pubkey }: { pubkey: string }) {
  const { t } = useTranslation()
  const { pubkey: accountPubkey } = useNostr()
  const { mutePubkeySet, mutePubkey, unmutePubkey } = useMuteList()
  const isMuted = useMemo(() => mutePubkeySet.has(pubkey), [mutePubkeySet, pubkey])
  const [menuOpen, setMenuOpen] = useState(false)
  const [isQrCodeOpen, setIsQrCodeOpen] = useState(false)
  const deferAction = useDeferredAction()
  const isSelf = pubkey === accountPubkey

  const openDialogFromMenu = (setDialogOpen: (open: boolean) => void) => {
    setMenuOpen(false)
    deferAction(() => setDialogOpen(true))
  }

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="q-i q-i-small"
            data-tip={t('More')}
            aria-label={t('More')}
          >
            <IconDotGrid1x3Horizontal size={20} />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(pubkeyToNpub(pubkey) ?? '')
                toast.success(t('Account ID copied', { defaultValue: 'Account ID copied' }))
              } catch (error) {
                console.error('Failed to copy Account ID:', error)
                toast.error('Failed to copy')
              }
            }}
          >
            <IconSquareBehindSquare1 />
            {t('Copy Account ID', { defaultValue: 'Copy Account ID' })}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault()
              openDialogFromMenu(setIsQrCodeOpen)
            }}
          >
            <IconQrCode />
            {t('Show QR code')}
          </DropdownMenuItem>
          {!isSelf && (
            <>
              {isMuted ? (
                <DropdownMenuItem
                  onClick={() => {
                    unmutePubkey(pubkey)
                    toast.success('User unmuted')
                  }}
                  className="text-destructive focus:text-destructive"
                >
                  <IconBell />
                  {t('Unmute user')}
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onClick={() => {
                    mutePubkey(pubkey)
                    toast.success('User muted')
                  }}
                  className="text-destructive focus:text-destructive"
                >
                  <IconBellOff />
                  {t('Mute user')}
                </DropdownMenuItem>
              )}
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <AccountCode pubkey={pubkey} open={isQrCodeOpen} setOpen={setIsQrCodeOpen} />
    </>
  )
}
