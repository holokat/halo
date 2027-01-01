import { IconArrowBoxLeft } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowBoxLeft'
import { IconArrowBoxRight } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowBoxRight'
import { IconArrowLeftRight } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowLeftRight'
import { IconBulletList } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBulletList'
import { IconPeopleAdd } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPeopleAdd'
import { IconQrCode } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconQrCode'
import { IconSettingsGear1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconSettingsGear1'
import { IconSquareBehindSquare1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconSquareBehindSquare1'
import { IconUser } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconUser'
import AccountCode from '@/components/AccountCode'
import InviteShare from '@/components/InviteShare'
import LoginDialog from '@/components/LoginDialog'
import LogoutDialog from '@/components/LogoutDialog'
import { SimpleUserAvatar } from '@/components/UserAvatar'
import { SimpleUsername } from '@/components/Username'
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { toProfile, toSettings } from '@/lib/link'
import { pubkeyToNpub } from '@/lib/pubkey'
import { cn } from '@/lib/utils'
import { usePrimaryPage, useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { ComponentType, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { NavGlyph } from './NavIcon'

type TItem = {
  icon: ComponentType<{ size?: number; className?: string }>
  label: string
  run: () => void
}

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
  const [inviteOpen, setInviteOpen] = useState(false)

  const copy = async (text: string | null, message: string) => {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      toast.success(message)
    } catch {
      toast.error(t('Failed to copy'))
    }
  }

  const settings = { icon: IconSettingsGear1, label: t('Settings'), run: () => push(toSettings()) }
  // Lists has a tab wherever the bar has room for it.
  const lists = isSmallScreen
    ? [{ icon: IconBulletList, label: t('Lists'), run: () => navigate('lists') }]
    : []
  const items: TItem[] = pubkey
    ? [
        {
          icon: IconUser,
          label: t('Your profile', { defaultValue: 'Your profile' }),
          run: () => push(toProfile(pubkey))
        },
        ...lists,
        settings,
        {
          icon: IconPeopleAdd,
          label: t('Invite someone', { defaultValue: 'Invite someone' }),
          run: () => setInviteOpen(true)
        },
        {
          icon: IconSquareBehindSquare1,
          label: t('Copy Account ID', { defaultValue: 'Copy Account ID' }),
          run: () =>
            void copy(
              pubkeyToNpub(pubkey),
              t('Account ID copied', { defaultValue: 'Account ID copied' })
            )
        },
        {
          icon: IconQrCode,
          label: t('Show QR code', { defaultValue: 'Show QR code' }),
          run: () => setQrOpen(true)
        },
        { icon: IconArrowLeftRight, label: t('Switch account'), run: () => setLoginOpen(true) },
        { icon: IconArrowBoxLeft, label: t('Logout'), run: () => setLogoutOpen(true) }
      ]
    : [
        { icon: IconArrowBoxRight, label: t('Login'), run: () => void checkLogin() },
        ...lists,
        settings
      ]

  const trigger = pubkey ? (
    <SimpleUserAvatar userId={pubkey} className="size-9" />
  ) : (
    <NavGlyph icon="account" />
  )

  return (
    <>
      {isSmallScreen ? (
        <>
          <button
            type="button"
            className="q-i"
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
                    className="flex min-h-12 items-center gap-4 text-start text-[17px]"
                    onClick={() => {
                      setOpen(false)
                      setTimeout(item.run, 0)
                    }}
                  >
                    <item.icon size={22} className="shrink-0 text-muted-foreground" />
                    {item.label}
                  </button>
                ))}
              </div>
            </DrawerContent>
          </Drawer>
        </>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger
            className={cn('q-i', pubkey && 'q-i-me')}
            data-tip={t('Account')}
            aria-label={t('Account')}
          >
            {trigger}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={10} className="min-w-56 max-w-72">
            {pubkey && (
              <DropdownMenuLabel className="text-base">
                <SimpleUsername userId={pubkey} className="truncate" />
              </DropdownMenuLabel>
            )}
            {items.map((item) => (
              <DropdownMenuItem key={item.label} onSelect={() => setTimeout(item.run, 0)}>
                <item.icon />
                {item.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <LoginDialog open={loginOpen} setOpen={setLoginOpen} />
      <LogoutDialog open={logoutOpen} setOpen={setLogoutOpen} />
      {pubkey && (
        <>
          <AccountCode pubkey={pubkey} open={qrOpen} setOpen={setQrOpen} />
          <InviteShare pubkey={pubkey} open={inviteOpen} setOpen={setInviteOpen} />
        </>
      )}
    </>
  )
}
