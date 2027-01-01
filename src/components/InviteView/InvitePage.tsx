import { IconPeopleAdd } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPeopleAdd'
import HaloStage from '@/components/AccountManager/HaloStage'
import { KeysDisplay } from '@/components/AccountManager/SignupOnboarding'
import SignupProfile, {
  createSignupKeys,
  TSignupKeys,
  TSignupProfileResult
} from '@/components/AccountManager/SignupProfile'
import { HaloWordmark } from '@/components/HaloMark'
import LoginDialog from '@/components/LoginDialog'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { useFetchFollowings, useFetchProfile } from '@/hooks'
import { createFollowListDraftEvent } from '@/lib/draft-event'
import { persistStoredFeedInfo, upsertStoredCustomFeed } from '@/lib/feed-sync'
import { useFollowList } from '@/providers/FollowListProvider'
import { useNostr } from '@/providers/NostrProvider'
import '@/styles/login.css'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { TInviteViewProps } from '.'

type TStep = 'welcome' | 'profile' | 'keys'

/** As many as fit on the rings below the halo. */
const FRIENDS_SHOWN = 14

export default function InvitePage({ inviterPubkey, open, onClose }: TInviteViewProps) {
  const { t } = useTranslation()
  const { pubkey, publish, updateFollowListEvent } = useNostr()
  const { followings: mine, followMultiple } = useFollowList()
  const { profile } = useFetchProfile(inviterPubkey)
  const { followings, isFetching } = useFetchFollowings(inviterPubkey)
  const [step, setStep] = useState<TStep>('welcome')
  const [making, setMaking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [loginOpen, setLoginOpen] = useState(false)
  const [signupKeys] = useState<TSignupKeys>(createSignupKeys)
  const [result, setResult] = useState<TSignupProfileResult | null>(null)

  const isOwn = pubkey === inviterPubkey
  const isMember = !!pubkey && step === 'welcome'
  const [withFriends, setWithFriends] = useState(true)
  const name = profile?.original_username || profile?.username || t('Someone')

  const friends = useMemo(
    () => followings.filter((person) => person !== inviterPubkey && person !== pubkey),
    [followings, inviterPubkey, pubkey]
  )
  const shown = useMemo(() => friends.slice(0, FRIENDS_SHOWN), [friends])
  // Signing up takes a minute, and their follow list may arrive during it.
  const toFollow = useRef<string[]>([])
  useEffect(() => {
    toFollow.current = [inviterPubkey, ...(withFriends ? friends : [])]
  }, [inviterPubkey, withFriends, friends])

  const alreadyFollowsAll =
    isMember && toFollowNow(inviterPubkey, withFriends, friends).every((p) => mine.includes(p))

  const followAsMember = async () => {
    setBusy(true)
    try {
      await followMultiple(toFollow.current)
      toast.success(t('You are now following {{name}}', { name }))
      onClose()
    } catch (error) {
      console.error('Failed to follow from an invite:', error)
      toast.error(t('Failed to follow users. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  const finishSignup = async (signup: TSignupProfileResult) => {
    try {
      const followList = await publish(
        createFollowListDraftEvent(toFollow.current.map((person) => ['p', person]))
      )
      await updateFollowListEvent(followList)
      upsertStoredCustomFeed(signup.interestsFeed, signup.pubkey)
      persistStoredFeedInfo({ feedType: 'following' }, signup.pubkey)
    } catch (error) {
      console.error('Failed to follow from an invite:', error)
      toast.error(t('Failed to follow users. Please try again.'))
    } finally {
      setResult(signup)
      setStep('keys')
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && step === 'welcome' && onClose()}>
      <DialogContent
        withoutClose
        aria-describedby={undefined}
        style={{ borderRadius: 0 }}
        className="l-arrive left-0 top-0 block h-dvh w-screen max-w-none translate-x-0 translate-y-0 overflow-hidden bg-background p-0 outline-none data-[state=closed]:slide-out-to-left-0 data-[state=closed]:slide-out-to-top-0 data-[state=open]:slide-in-from-left-0 data-[state=open]:slide-in-from-top-0 data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100"
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement).focus()
        }}
      >
        <div
          className="l-login"
          data-art="true"
          data-arrive="true"
          data-step={step === 'welcome' ? undefined : step}
          data-making={making}
        >
          <HaloStage person={inviterPubkey} friends={shown} making={making} />
          <div className="l-side">
            {step === 'welcome' ? (
              <div>
                <HaloWordmark className="l-brand" />
                <DialogTitle className="l-headline" dir="auto">
                  {t('{{name}} invited you to Halo', {
                    name,
                    defaultValue: '{{name}} invited you to Halo'
                  })}
                </DialogTitle>
                <p className="l-lead">
                  {isMember && !isOwn
                    ? t('InviteAboutMember', {
                        defaultValue:
                          'You already have an account, so all that is left is to follow them.'
                      })
                    : t('InviteAbout', {
                        defaultValue:
                          'A quiet place to read and talk with real people. Joining takes a minute, with no email or phone number.'
                      })}
                </p>
                {friends.length > 0 && (
                  <label className="l-along">
                    <span>
                      {t('Also follow {{count}} people they follow', { count: friends.length })}
                    </span>
                    <Switch checked={withFriends} onCheckedChange={setWithFriends} />
                  </label>
                )}
                <div className="l-new mt-8">
                  {isOwn ? (
                    <button type="button" className="l-go" onClick={onClose}>
                      {t('Close preview', { defaultValue: 'Close preview' })}
                    </button>
                  ) : isMember ? (
                    <>
                      <button
                        type="button"
                        className="l-go"
                        disabled={busy || alreadyFollowsAll || (withFriends && isFetching)}
                        onClick={() => void followAsMember()}
                      >
                        <IconPeopleAdd size={20} />
                        {alreadyFollowsAll
                          ? t('Already following', { defaultValue: 'Already following' })
                          : busy
                            ? t('Following...')
                            : t('Follow {{name}}', { name })}
                      </button>
                      <button type="button" className="l-small" onClick={onClose}>
                        {t('Go to my feed', { defaultValue: 'Go to my feed' })}
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="l-go" onClick={() => setStep('profile')}>
                        <IconPeopleAdd size={20} />
                        {t('Join {{name}}', { name, defaultValue: 'Join {{name}}' })}
                      </button>
                      <button type="button" className="l-small" onClick={() => setLoginOpen(true)}>
                        {t('I have an account', { defaultValue: 'I have an account' })}
                      </button>
                      <button type="button" className="l-small" onClick={onClose}>
                        {t('Look around first', { defaultValue: 'Look around first' })}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <>
                <DialogTitle className="sr-only">{t('Sign up')}</DialogTitle>
                {step === 'profile' ? (
                  <SignupProfile
                    back={() => setStep('welcome')}
                    signupKeys={signupKeys}
                    onProfileComplete={finishSignup}
                    onMaking={setMaking}
                    inviterPubkey={inviterPubkey}
                  />
                ) : (
                  result && (
                    <KeysDisplay keys={result.keys} profile={result.profile} onComplete={onClose} />
                  )
                )}
              </>
            )}
          </div>
        </div>
        <LoginDialog open={loginOpen} setOpen={setLoginOpen} />
      </DialogContent>
    </Dialog>
  )
}

const toFollowNow = (inviter: string, withFriends: boolean, friends: string[]) => [
  inviter,
  ...(withFriends ? friends : [])
]
