import PubkeyCopy from '@/components/PubkeyCopy'
import QrCodeComponent from '@/components/QrCode'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { Drawer, DrawerContent } from '@/components/ui/drawer'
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
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { nip19 } from 'nostr-tools'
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
                toast.success('Public key copied')
              } catch (error) {
                console.error('Failed to copy public key:', error)
                toast.error('Failed to copy')
              }
            }}
          >
            {t('Copy public key')}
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
      <NpubQrCodeDialog open={isQrCodeOpen} onOpenChange={setIsQrCodeOpen} pubkey={pubkey} />
    </>
  )
}

function NpubQrCodeDialog({
  pubkey,
  open,
  onOpenChange
}: {
  pubkey: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const npub = useMemo(() => (pubkey ? nip19.npubEncode(pubkey) : ''), [pubkey])

  if (!npub) return null

  const content = (
    <div className="w-full flex flex-col items-center gap-4 p-8">
      <div className="flex items-center w-full gap-2 pointer-events-none px-1">
        <UserAvatar size="medium" userId={pubkey} />
        <div className="flex-1 w-0">
          <Username userId={pubkey} className="text-base font-semibold truncate" />
        </div>
      </div>
      <QrCodeComponent size={256} value={`nostr:${npub}`} />
      <div className="flex flex-col items-center">
        <PubkeyCopy pubkey={pubkey} />
      </div>
    </div>
  )

  if (isSmallScreen) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent label={t('QR code')}>{content}</DrawerContent>
      </Drawer>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
