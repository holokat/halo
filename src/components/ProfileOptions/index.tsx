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
          <button type="button" className="q-w">
            {t('More')}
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
            {t('Copy Account ID', { defaultValue: 'Copy Account ID' })}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault()
              openDialogFromMenu(setIsQrCodeOpen)
            }}
          >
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
