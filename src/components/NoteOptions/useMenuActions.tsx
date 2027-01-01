import { askConfirm } from '@/lib/ask'
import { toNoteUrl } from '@/lib/link'
import { useMuteList } from '@/providers/MuteListProvider'
import { useNostr } from '@/providers/NostrProvider'
import { usePinList } from '@/providers/PinListProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { IconBell as Bell } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBell'
import { IconBellOff as BellOff } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBellOff'
import { IconChainLink1 as Link } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconChainLink1'
import { IconPin as Pin } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPin'
import { IconUnpin as PinOff } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconUnpin'
import { IconShieldCrossed as ShieldAlert } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconShieldCrossed'
import { IconShieldCheck as ShieldCheck } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconShieldCheck'
import { IconShareOs as ShareIcon } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconShareOs'
import { IconTrashCan as Trash2 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconTrashCan'
import { IconFlag1 as Flag } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconFlag1'
import { type Event, kinds } from 'nostr-tools'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

export interface SubMenuAction {
  label: React.ReactNode
  onClick: () => void
  className?: string
}

export interface MenuAction {
  icon: React.ComponentType
  label: string
  onClick?: () => void
  className?: string
  subMenu?: SubMenuAction[]
}

export function useMenuActions({
  event,
  closeDrawer,
  setIsReportDialogOpen,
  share
}: {
  event: Event
  closeDrawer: () => void
  setIsReportDialogOpen: (open: boolean) => void
  /** Given where there is no room for a Share button beside the note. */
  share?: () => void
}) {
  const { t } = useTranslation()
  const { pubkey, attemptDelete, checkLogin } = useNostr()
  const { mutePubkey, unmutePubkey, mutePubkeySet } = useMuteList()
  const { pinnedEventHexIdSet, pin, unpin } = usePinList()
  const { markedPubkeys, markSpam, removeSpamMark } = useSpamFilter()
  const isMuted = mutePubkeySet.has(event.pubkey)
  const isMarkedSpam = markedPubkeys.has(event.pubkey.trim().toLowerCase())

  return useMemo(() => {
    const actions: MenuAction[] = [
      {
        icon: Link,
        label: t('Copy link'),
        onClick: async () => {
          try {
            await navigator.clipboard.writeText(toNoteUrl(event))
            toast.success(t('Link copied', { defaultValue: 'Link copied' }))
          } catch (error) {
            console.error('Failed to copy share link:', error)
            toast.error(t('Failed to copy'))
          }
          closeDrawer()
        }
      }
    ]

    if (share) {
      actions.push({
        icon: ShareIcon,
        label: t('Share', { defaultValue: 'Share' }),
        onClick: () => {
          closeDrawer()
          share()
        }
      })
    }

    if (event.pubkey === pubkey && event.kind === kinds.ShortTextNote) {
      const pinned = pinnedEventHexIdSet.has(event.id)
      actions.push({
        icon: pinned ? PinOff : Pin,
        label: pinned ? t('Unpin from profile') : t('Pin to profile'),
        onClick: async () => {
          closeDrawer()
          await (pinned ? unpin(event) : pin(event))
        }
      })
    }

    if (pubkey && event.pubkey !== pubkey) {
      actions.push(
        {
          icon: isMarkedSpam ? ShieldCheck : ShieldAlert,
          label: isMarkedSpam
            ? t('Remove spam mark', { defaultValue: 'Remove spam mark' })
            : t('Mark as spam', { defaultValue: 'Mark as spam' }),
          onClick: () => {
            closeDrawer()
            if (isMarkedSpam) {
              removeSpamMark(event.pubkey)
              toast.success(t('Spam mark removed', { defaultValue: 'Spam mark removed' }))
            } else {
              markSpam(event.pubkey)
              toast.success(t('Author marked as spam', { defaultValue: 'Author marked as spam' }))
            }
          }
        },
        {
          icon: isMuted ? Bell : BellOff,
          label: isMuted ? t('Unmute user') : t('Mute user'),
          onClick: () => {
            closeDrawer()
            if (isMuted) {
              unmutePubkey(event.pubkey)
              toast.success(t('User unmuted', { defaultValue: 'User unmuted' }))
            } else {
              mutePubkey(event.pubkey)
              toast.success(t('User muted', { defaultValue: 'User muted' }))
            }
          },
          className: 'text-destructive focus:text-destructive'
        }
      )
    }

    actions.push({
      icon: Flag,
      label: t('Report'),
      className: 'text-destructive focus:text-destructive',
      onClick: () => {
        closeDrawer()
        void checkLogin(() => setIsReportDialogOpen(true))
      }
    })

    if (pubkey && event.pubkey === pubkey) {
      actions.push({
        icon: Trash2,
        label: t('Delete note', { defaultValue: 'Delete note' }),
        onClick: () => {
          closeDrawer()
          void askConfirm({
            title: t('Delete this note?', { defaultValue: 'Delete this note?' }),
            text: t('This can’t be undone.', { defaultValue: 'This can’t be undone.' }),
            yes: t('Delete', { defaultValue: 'Delete' })
          })
            .then((yes) => (yes ? attemptDelete(event) : undefined))
            .catch((error) => toast.error((error as Error).message || t('Failed to delete')))
        },
        className: 'text-destructive focus:text-destructive'
      })
    }

    return actions
  }, [
    attemptDelete,
    checkLogin,
    closeDrawer,
    event,
    isMarkedSpam,
    isMuted,
    markSpam,
    mutePubkey,
    pinnedEventHexIdSet,
    pin,
    pubkey,
    removeSpamMark,
    setIsReportDialogOpen,
    share,
    t,
    unmutePubkey,
    unpin
  ])
}
