import { KeysDisplay } from '@/components/AccountManager/SignupOnboarding'
import { SettingSwitch } from '@/components/Settings'
import { persistStoredFeedInfo, upsertStoredCustomFeed } from '@/lib/feed-sync'
import { useState, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import UserAvatar from '@/components/UserAvatar'
import { useFetchProfile, useFetchFollowings } from '@/hooks'
import { toast } from 'sonner'
import SignupProfile, {
  createSignupKeys,
  TSignupProfileResult,
  TSignupKeys
} from '@/components/AccountManager/SignupProfile'
import { useNostr } from '@/providers/NostrProvider'
import { createFollowListDraftEvent } from '@/lib/draft-event'

interface InviteWelcomeFlowProps {
  open: boolean
  onClose: () => void
  inviterPubkey: string
}

type FlowStep = 'welcome' | 'profile' | 'keys'

export default function InviteWelcomeFlow({
  open,
  onClose,
  inviterPubkey
}: InviteWelcomeFlowProps) {
  const { t } = useTranslation()
  const { publish, updateFollowListEvent } = useNostr()
  const { profile: inviterProfile, isFetching: fetchingProfile } = useFetchProfile(inviterPubkey)
  const { followings: inviterFollowings, isFetching: fetchingFollowings } =
    useFetchFollowings(inviterPubkey)

  const [currentStep, setCurrentStep] = useState<FlowStep>('welcome')
  const [followInviterFollows, setFollowInviterFollows] = useState(true)
  const [isProcessing, setIsProcessing] = useState(false)
  const [signupKeys] = useState<TSignupKeys>(createSignupKeys)

  // Store keys and profile data to pass through steps
  const [generatedKeys, setGeneratedKeys] = useState<{ nsec: string; npub: string } | null>(null)
  const [profileData, setProfileData] = useState<{ displayName: string; username: string }>({
    displayName: '',
    username: ''
  })

  const filteredInviterFollowings = useMemo(() => {
    return inviterFollowings.filter((pk) => pk !== inviterPubkey)
  }, [inviterFollowings, inviterPubkey])

  const handleJoinClick = () => {
    setCurrentStep('profile')
  }

  const handleProfileComplete = async ({
    pubkey,
    keys,
    profile,
    interestsFeed
  }: TSignupProfileResult) => {
    setIsProcessing(true)
    try {
      const pubkeysToFollow: string[] = [inviterPubkey]
      if (followInviterFollows && filteredInviterFollowings.length > 0) {
        pubkeysToFollow.push(...filteredInviterFollowings)
      }

      const pTags = pubkeysToFollow.map((pk) => ['p', pk] as [string, string])
      const followListDraftEvent = createFollowListDraftEvent(pTags)
      const newFollowListEvent = await publish(followListDraftEvent)
      await updateFollowListEvent(newFollowListEvent)

      upsertStoredCustomFeed(interestsFeed, pubkey)

      persistStoredFeedInfo({ feedType: 'custom', id: interestsFeed.id }, pubkey)

      toast.success(
        followInviterFollows && filteredInviterFollowings.length > 0
          ? t('Welcome! You are now following {{count}} people', {
              count: pubkeysToFollow.length
            })
          : t('Welcome! You are now following {{name}}', {
              name: inviterProfile?.original_username || inviterProfile?.username || 'your inviter'
            })
      )
    } catch (error) {
      console.error('Failed to finish invite onboarding:', error)
      toast.error(t('Failed to follow users. Please try again.'))
    } finally {
      setGeneratedKeys(keys)
      setProfileData(profile)
      setCurrentStep('keys')
      setIsProcessing(false)
    }
  }

  const handleKeysComplete = () => {
    onClose()
  }

  const inviterName = inviterProfile?.original_username || inviterProfile?.username

  // Show welcome screen with inviter info
  if (currentStep === 'welcome') {
    return (
      <Dialog open={open} onOpenChange={(open) => !open && !isProcessing && onClose()}>
        <DialogContent
          className="sm:max-w-md"
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <UserAvatar userId={inviterPubkey} size="large" noLink />
          <DialogHeader>
            <DialogTitle>
              {t('{{name}} invites you to Halo!', { name: inviterName ?? t('Someone') })}
            </DialogTitle>
          </DialogHeader>
          {filteredInviterFollowings.length > 0 && (
            <SettingSwitch
              id="follow-inviter-follows"
              label={t('Also follow {{count}} people they follow', {
                count: filteredInviterFollowings.length
              })}
              checked={followInviterFollows}
              onChange={setFollowInviterFollows}
              disabled={isProcessing}
            />
          )}
          <div className="q-row">
            <button
              type="button"
              className="q-act"
              onClick={handleJoinClick}
              disabled={isProcessing || fetchingProfile || fetchingFollowings}
            >
              {t('Join and follow {{name}}', { name: inviterName ?? t('them') })}
            </button>
            <button type="button" className="q-w" onClick={onClose}>
              {t('Look around first', { defaultValue: 'Look around first' })}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  // Show signup profile form
  if (currentStep === 'profile') {
    return (
      <Dialog open={open} onOpenChange={(open) => !open && !isProcessing && onClose()}>
        <DialogContent
          className="max-h-[90vh] overflow-y-auto sm:max-w-md"
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <DialogTitle className="sr-only">{t('Sign up')}</DialogTitle>
          <SignupProfile
            back={() => setCurrentStep('welcome')}
            signupKeys={signupKeys}
            onProfileComplete={handleProfileComplete}
            inviterPubkey={inviterPubkey}
          />
        </DialogContent>
      </Dialog>
    )
  }

  // Show keys display (imported from SignupOnboarding)
  if (currentStep === 'keys' && generatedKeys) {
    return (
      <Dialog open={open} onOpenChange={(open) => !open && onClose()}>
        <DialogContent
          className="max-h-[90vh] overflow-y-auto sm:max-w-md"
          onPointerDownOutside={(e) => e.preventDefault()}
          onEscapeKeyDown={(e) => e.preventDefault()}
        >
          <DialogTitle className="sr-only">{t('Sign up')}</DialogTitle>
          <KeysDisplay keys={generatedKeys} profile={profileData} onComplete={handleKeysComplete} />
        </DialogContent>
      </Dialog>
    )
  }

  return null
}
