import LoginDialog from '@/components/LoginDialog'
import LogoutDialog from '@/components/LogoutDialog'
import NpubQrCode from '@/components/NpubQrCode'
import { SimpleUserAvatar } from '@/components/UserAvatar'
import { SimpleUsername } from '@/components/Username'
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { buildInviteUrl } from '@/lib/invite'
import { toProfile, toSettings } from '@/lib/link'
import { pubkeyToNpub } from '@/lib/pubkey'
import { cn } from '@/lib/utils'
import { usePrimaryPage, useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

type TItem = { label: string; run: () => void }

export default function AccountMenu() {
  const { t } = useTranslation()
  const { pubkey, checkLogin } = useNostr()
  const { isSmallScreen } = useScreenSize()
  const { navigate } = usePrimaryPage()
  const { push } = useSecondaryPage()
  const [open, setOpen] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)

  const copy = async (text: string | null, message: string) => {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      toast.success(message)
    } catch {
      toast.error(t('Failed to copy'))
    }
  }

  // Pages without a tab of their own. Lists has one wherever the bar has room for it.
  const places: TItem[] = [
    { label: t('Reads'), run: () => navigate('reads') },
    ...(isSmallScreen ? [{ label: t('Lists'), run: () => navigate('lists') }] : []),
    {
      label: t('Live', { defaultValue: 'Live' }),
      run: () => navigate('livestreams')
    }
  ]
  const items: TItem[] = pubkey
    ? [
        {
          label: t('Your profile', { defaultValue: 'Your profile' }),
          run: () => push(toProfile(pubkey))
        },
        ...places,
        { label: t('Settings'), run: () => push(toSettings()) },
        {
          label: t('Copy invite link', { defaultValue: 'Copy invite link' }),
          run: () =>
            void copy(
              buildInviteUrl(pubkey, window.location.origin),
              t('Invite link copied to clipboard!')
            )
        },
        {
          label: t('Copy npub'),
          run: () => void copy(pubkeyToNpub(pubkey), t('Public key copied to clipboard!'))
        },
        {
          label: t('Show QR code', { defaultValue: 'Show QR code' }),
          run: () => setQrOpen(true)
        },
        { label: t('Switch account'), run: () => setLoginOpen(true) },
        { label: t('Logout'), run: () => setLogoutOpen(true) }
      ]
    : [
        { label: t('Login'), run: () => void checkLogin() },
        ...places,
        { label: t('Settings'), run: () => push(toSettings()) }
      ]

  const trigger = pubkey ? (
    <SimpleUserAvatar userId={pubkey} className="size-9" />
  ) : (
    <span className="q-w">
      {isSmallScreen ? t('More', { defaultValue: 'More' }) : t('Account')}
    </span>
  )

  return (
    <>
      {isSmallScreen ? (
        <>
          <button
            type="button"
            className="flex min-h-12 items-center"
            onClick={() => setOpen(true)}
            aria-label={t('Account')}
            aria-haspopup="dialog"
          >
            {trigger}
          </button>
          <Drawer open={open} onOpenChange={setOpen}>
            <DrawerContent aria-describedby={undefined}>
              <DrawerTitle className="px-6 pb-3 pt-2">
                {pubkey ? <SimpleUsername userId={pubkey} className="truncate" /> : t('Account')}
              </DrawerTitle>
              <div className="grid overflow-y-auto px-6 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
                {items.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="min-h-12 text-start text-[17px]"
                    onClick={() => {
                      setOpen(false)
                      setTimeout(item.run, 0)
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </DrawerContent>
          </Drawer>
        </>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger className={cn(pubkey && 'rounded-full')} aria-label={t('Account')}>
            {trigger}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={10} className="min-w-56">
            {items.map((item) => (
              <DropdownMenuItem key={item.label} onSelect={() => setTimeout(item.run, 0)}>
                {item.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <LoginDialog open={loginOpen} setOpen={setLoginOpen} />
      <LogoutDialog open={logoutOpen} setOpen={setLogoutOpen} />
      {pubkey && <NpubQrCode pubkey={pubkey} variant="dialog" open={qrOpen} setOpen={setQrOpen} />}
    </>
  )
}
