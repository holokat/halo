import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useFollowList } from '@/providers/FollowListProvider'
import { useMemo, useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import Username from '../Username'
import LoginDialog from '../LoginDialog'

interface ListPreviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  listId: string
  ownerPubkey: string
  title: string
  description?: string
  image?: string
  pubkeys: string[]
  isStandalone?: boolean // When true, this is shown from a shared link (no view list button)
}

export default function ListPreviewDialog({
  open,
  onOpenChange,
  listId,
  ownerPubkey,
  title,
  description,
  image,
  pubkeys,
  isStandalone = false
}: ListPreviewDialogProps) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const { pubkey: myPubkey } = useNostr()
  const { followings, followMultiple } = useFollowList()
  const [isFollowingAll, setIsFollowingAll] = useState(false)
  const [hasFollowed, setHasFollowed] = useState(false)
  const [loginDialogOpen, setLoginDialogOpen] = useState(false)
  const [pendingFollow, setPendingFollow] = useState(false)

  // Calculate unfollowed users
  const unfollowedUsers = useMemo(() => {
    if (!myPubkey) return pubkeys
    return pubkeys.filter((pubkey) => pubkey !== myPubkey && !followings.includes(pubkey))
  }, [pubkeys, followings, myPubkey])

  // Store list info in sessionStorage for auto-follow after login/signup
  useEffect(() => {
    if (isStandalone && !myPubkey) {
      // Store the list data so we can auto-follow after authentication
      sessionStorage.setItem(
        'pendingListFollow',
        JSON.stringify({
          listId,
          ownerPubkey,
          title,
          description,
          image,
          pubkeys
        })
      )
    }
  }, [isStandalone, myPubkey, listId, ownerPubkey, title, description, image, pubkeys])

  const handleSignInAndFollow = () => {
    // Mark that we want to follow after login
    setPendingFollow(true)
    setLoginDialogOpen(true)
  }

  const handleFollowAll = async () => {
    if (!myPubkey) {
      // User not logged in, open login dialog
      setPendingFollow(true)
      setLoginDialogOpen(true)
      return
    }

    if (unfollowedUsers.length === 0) {
      toast.info(t('You are already following everyone in this list'))
      return
    }

    setIsFollowingAll(true)

    try {
      // Follow all users in a single operation
      await followMultiple(unfollowedUsers)

      const count = unfollowedUsers.length
      const word = count === 1 ? t('user') : t('users')
      toast.success(t('Followed {{count}} {{word}}', { count, word }))

      // Mark as followed
      setHasFollowed(true)
    } catch (error) {
      console.error('Failed to follow all:', error)
      toast.error(t('Failed to follow all users'))
    } finally {
      setIsFollowingAll(false)
    }
  }

  // Auto-follow all users after login
  useEffect(() => {
    if (pendingFollow && myPubkey && unfollowedUsers.length > 0) {
      setPendingFollow(false)
      handleFollowAll()
    }
  }, [pendingFollow, myPubkey, unfollowedUsers.length])

  const content = (
    <div>
      {image && <img src={image} alt="" className="mb-5 h-44 w-full rounded-lg object-cover" />}
      <p className="q-title-sm">{title}</p>
      <p className="mt-1 text-muted-foreground">
        {t('{{count}} people', {
          count: pubkeys.length,
          defaultValue_one: '{{count}} person',
          defaultValue: '{{count}} people'
        })}{' '}
        {t('by', { defaultValue: 'by' })}{' '}
        <Username userId={ownerPubkey} className="inline" noLink />
      </p>
      {description && <p className="qr mt-3">{description}</p>}
      <div className="q-row mt-6">
        {!myPubkey ? (
          <>
            <button type="button" className="q-act" onClick={handleSignInAndFollow}>
              {t('Sign in and follow all')}
            </button>
            <button type="button" className="q-w" onClick={handleSignInAndFollow}>
              {t('Create a profile', { defaultValue: 'Create a profile' })}
            </button>
          </>
        ) : hasFollowed || unfollowedUsers.length === 0 ? (
          <span className="text-muted-foreground" role="status">
            {t('You follow everyone here.', { defaultValue: 'You follow everyone here.' })}
          </span>
        ) : (
          <button
            type="button"
            className="q-act"
            onClick={handleFollowAll}
            disabled={isFollowingAll}
          >
            {isFollowingAll
              ? t('Following...')
              : t('Follow {{count}}', { count: unfollowedUsers.length })}
          </button>
        )}
      </div>
    </div>
  )

  if (isSmallScreen) {
    return (
      <>
        <Drawer open={open} onOpenChange={onOpenChange}>
          <DrawerContent className="px-6 pb-8">
            <DrawerHeader>
              <DrawerTitle>{t('Your Starter Pack')}</DrawerTitle>
            </DrawerHeader>
            {content}
          </DrawerContent>
        </Drawer>
        <LoginDialog open={loginDialogOpen} setOpen={setLoginDialogOpen} />
      </>
    )
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('Your Starter Pack')}</DialogTitle>
            <DialogDescription>{t('Follow all members from this curated list')}</DialogDescription>
          </DialogHeader>
          {content}
        </DialogContent>
      </Dialog>
      <LoginDialog open={loginDialogOpen} setOpen={setLoginDialogOpen} />
    </>
  )
}
