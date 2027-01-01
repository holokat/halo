import { SettingSwitch } from '@/components/Settings'
import { useState, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import UserAvatar from '@/components/UserAvatar'
import { useNostr } from '@/providers/NostrProvider'
import { useFetchProfile, useFetchFollowings } from '@/hooks'
import { useFollowList } from '@/providers/FollowListProvider'
import { toast } from 'sonner'

interface InviteWelcomeDialogProps {
  open: boolean
  onClose: () => void
  inviterPubkey: string
}

export default function InviteWelcomeDialog({
  open,
  onClose,
  inviterPubkey
}: InviteWelcomeDialogProps) {
  const { t } = useTranslation()
  const { pubkey } = useNostr()
  const { profile: inviterProfile } = useFetchProfile(inviterPubkey)
  const { followings: inviterFollowings, isFetching: fetchingFollowings } =
    useFetchFollowings(inviterPubkey)
  const { followMultiple } = useFollowList()
  const [followInviter, setFollowInviter] = useState(true)
  const [followInviterFollows, setFollowInviterFollows] = useState(true)
  const [isProcessing, setIsProcessing] = useState(false)

  // Filter out the current user from inviter's followings
  const filteredInviterFollowings = useMemo(() => {
    if (!pubkey) return inviterFollowings
    return inviterFollowings.filter((pk) => pk !== pubkey)
  }, [inviterFollowings, pubkey])

  const handleContinue = async () => {
    if (!pubkey || isProcessing || fetchingFollowings) return

    setIsProcessing(true)
    try {
      const pubkeysToFollow: string[] = []

      if (followInviter) {
        pubkeysToFollow.push(inviterPubkey)
      }

      if (followInviterFollows) {
        pubkeysToFollow.push(...filteredInviterFollowings)
      }

      if (pubkeysToFollow.length > 0) {
        await followMultiple(pubkeysToFollow)

        const inviterName =
          inviterProfile?.original_username || inviterProfile?.username || 'your inviter'

        if (followInviter && followInviterFollows) {
          toast.success(
            t('You are now following {{name}} and {{count}} of their follows', {
              name: inviterName,
              count: filteredInviterFollowings.length
            })
          )
        } else if (followInviter) {
          toast.success(
            t('You are now following {{name}}', {
              name: inviterName
            })
          )
        } else if (followInviterFollows) {
          toast.success(
            t('You are now following {{count}} people', {
              count: filteredInviterFollowings.length
            })
          )
        }
      }

      onClose()
    } catch (error) {
      console.error('Failed to follow users:', error)
      toast.error(t('Failed to follow users. Please try again.'))
    } finally {
      setIsProcessing(false)
    }
  }

  if (!pubkey) return null

  // Get a proper display name for the inviter
  const inviterName =
    inviterProfile?.original_username || inviterProfile?.username || 'your inviter'

  return (
    <Dialog open={open} onOpenChange={(open) => !open && !isProcessing && onClose()}>
      <DialogContent className="sm:max-w-md">
        <UserAvatar userId={inviterPubkey} size="big" />
        <DialogHeader>
          <DialogTitle>{t('Welcome to Halo!')}</DialogTitle>
          <DialogDescription>
            {t('{{name}} invited you.', {
              name: inviterName,
              defaultValue: '{{name}} invited you.'
            })}
          </DialogDescription>
        </DialogHeader>
        <div>
          <SettingSwitch
            id="follow-inviter"
            label={t('Follow {{name}}', { name: inviterName })}
            checked={followInviter}
            onChange={setFollowInviter}
          />
          {(fetchingFollowings || filteredInviterFollowings.length > 0) && (
            <SettingSwitch
              id="follow-inviter-follows"
              label={
                fetchingFollowings
                  ? t('Also follow the people they follow', {
                      defaultValue: 'Also follow the people they follow'
                    })
                  : t('Also follow {{count}} people they follow', {
                      count: filteredInviterFollowings.length
                    })
              }
              checked={followInviterFollows}
              onChange={setFollowInviterFollows}
            />
          )}
        </div>
        <div className="q-row">
          <button
            type="button"
            className="q-act"
            onClick={handleContinue}
            disabled={
              isProcessing || fetchingFollowings || (!followInviter && !followInviterFollows)
            }
          >
            {isProcessing ? t('Following...') : t('Continue')}
          </button>
          <button type="button" className="q-w" onClick={onClose} disabled={isProcessing}>
            {t('Skip')}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
