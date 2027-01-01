import BackArrow from '@/components/BackArrow'
import '@/styles/login.css'
import LightningAddressField from '@/components/LightningAddressField'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  buildInterestsFeedHashtags,
  createInterestsCustomFeed,
  INTEREST_CATEGORIES,
  TInterestCategoryId
} from '@/lib/custom-feed'
import { createProfileDraftEvent } from '@/lib/draft-event'
import { normalizeLightningAddress } from '@/lib/lightning-address'
import { formatHandleValue } from '@/lib/onboarding'
import Uploader from '@/components/PostEditor/Uploader'
import { generateImageByPubkey } from '@/lib/pubkey'
import { useNostr } from '@/providers/NostrProvider'
import { TCustomFeed } from '@/types'
import { getPublicKey, generateSecretKey } from 'nostr-tools'
import { nsecEncode, npubEncode } from 'nostr-tools/nip19'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

type SignupProfileStep = 'identity' | 'photo' | 'bio' | 'interests' | 'loading'

export type TSignupKeys = {
  pubkey: string
  nsec: string
  npub: string
}

export type TSignupProfileResult = {
  pubkey: string
  keys: { nsec: string; npub: string }
  profile: { displayName: string; username: string }
  interestsFeed: TCustomFeed
}

export function createSignupKeys(): TSignupKeys {
  const sk = generateSecretKey()
  const nsec = nsecEncode(sk)
  const pubkey = getPublicKey(sk)
  const npub = npubEncode(pubkey)

  return { pubkey, nsec, npub }
}

export default function SignupProfile({
  back,
  onProfileComplete,
  inviterPubkey,
  signupKeys,
  onMaking
}: {
  back: () => void
  onProfileComplete: (result: TSignupProfileResult) => Promise<void> | void
  inviterPubkey?: string
  signupKeys: TSignupKeys
  /** Told when the account and its first feed start and stop being made. */
  onMaking?: (making: boolean) => void
}) {
  const { t } = useTranslation()
  const { startNewAccount, publish, updateProfileEvent } = useNostr()
  const [step, setStep] = useState<SignupProfileStep>('identity')
  const [displayName, setDisplayName] = useState('')
  const [username, setUsername] = useState('')
  const [about, setAbout] = useState('')
  const [lightning, setLightning] = useState('')
  const [avatar, setAvatar] = useState('')
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [selectedInterests, setSelectedInterests] = useState<TInterestCategoryId[]>([])
  const [hasCustomizedHandle, setHasCustomizedHandle] = useState(false)
  const [isPreparingAccount, setIsPreparingAccount] = useState(false)
  const signupAccountReadyRef = useRef(false)
  const signupAccountPromiseRef = useRef<Promise<void> | null>(null)

  const isMaking = step === 'loading'
  useEffect(() => {
    if (!isMaking) return
    onMaking?.(true)
    return () => onMaking?.(false)
  }, [isMaking, onMaking])

  const ensureSignupAccountReady = useCallback(async () => {
    if (signupAccountReadyRef.current) {
      return
    }

    if (!signupAccountPromiseRef.current) {
      signupAccountPromiseRef.current = (async () => {
        setIsPreparingAccount(true)
        try {
          await startNewAccount(signupKeys.nsec)
          signupAccountReadyRef.current = true

          // Let context consumers observe the new signer/account before follow-up onboarding work.
          await new Promise<void>((resolve) => {
            requestAnimationFrame(() => resolve())
          })
        } finally {
          setIsPreparingAccount(false)
          if (!signupAccountReadyRef.current) {
            signupAccountPromiseRef.current = null
          }
        }
      })()
    }

    await signupAccountPromiseRef.current
  }, [startNewAccount, signupKeys.nsec])

  const generatedAvatar = useMemo(() => {
    return generateImageByPubkey(signupKeys.pubkey)
  }, [signupKeys.pubkey])

  const continueFromIdentity = () => {
    if (!displayName.trim()) {
      return
    }

    setStep('photo')
  }

  const toggleInterest = (interestId: TInterestCategoryId) => {
    setSelectedInterests((current) =>
      current.includes(interestId)
        ? current.filter((value) => value !== interestId)
        : [...current, interestId]
    )
  }

  const publishProfile = async () => {
    const trimmedDisplayName = displayName.trim()
    const normalizedHandle = formatHandleValue(username)
    const trimmedAbout = about.trim()

    const profileContent: Record<string, unknown> = {}

    if (trimmedDisplayName) {
      profileContent.display_name = trimmedDisplayName
      profileContent.displayName = trimmedDisplayName
    }

    if (normalizedHandle || trimmedDisplayName) {
      profileContent.name = normalizedHandle || trimmedDisplayName
    }

    if (trimmedAbout) {
      profileContent.about = trimmedAbout
    }

    const lightningAddress = normalizeLightningAddress(lightning)
    if (lightningAddress) {
      profileContent.lud16 = lightningAddress
    }

    if (avatar) {
      profileContent.picture = avatar
    }

    if (inviterPubkey) {
      profileContent.joined_through = inviterPubkey
      profileContent.joined_at = Math.floor(Date.now() / 1000)
    }

    if (Object.keys(profileContent).length === 0) {
      return
    }

    const profileDraftEvent = createProfileDraftEvent(JSON.stringify(profileContent))
    const newProfileEvent = await publish(profileDraftEvent)
    await updateProfileEvent(newProfileEvent)
  }

  const finishOnboarding = async () => {
    if (selectedInterests.length < 3 || isPreparingAccount) {
      return
    }

    const normalizedDisplayName = displayName.trim()
    const normalizedHandle = formatHandleValue(username)
    const interestsFeed = createInterestsCustomFeed(buildInterestsFeedHashtags(selectedInterests))

    setStep('loading')
    try {
      await ensureSignupAccountReady()
      await publishProfile()

      await onProfileComplete({
        pubkey: signupKeys.pubkey,
        keys: { nsec: signupKeys.nsec, npub: signupKeys.npub },
        profile: {
          displayName: normalizedDisplayName,
          username: normalizedHandle
        },
        interestsFeed
      })
    } catch (error) {
      console.error('Failed to finish signup onboarding:', error)
      toast.error(
        t('Failed to create your account. Please try again.', {
          defaultValue: 'Failed to create your account. Please try again.'
        })
      )
      setStep('interests')
    }
  }

  const onAvatarUploadSuccess = ({ url }: { url: string }) => {
    setAvatar(url)
  }

  if (step === 'identity') {
    return (
      <form
        className="animate-in fade-in duration-300"
        onSubmit={(event) => {
          event.preventDefault()
          continueFromIdentity()
        }}
      >
        <BackArrow onClick={back} />
        <h2 className="l-title">What should we call you?</h2>
        <p className="mt-1 text-muted-foreground">It does not have to be your real name.</p>
        <div className="mt-8 grid gap-6">
          <div className="grid gap-2">
            <Label htmlFor="signup-displayname-input">{t('Display Name')}</Label>
            <Input
              id="signup-displayname-input"
              placeholder="Mr Bob"
              value={displayName}
              onChange={(event) => {
                const nextDisplayName = event.target.value
                setDisplayName(nextDisplayName)
                if (!hasCustomizedHandle) {
                  setUsername(formatHandleValue(nextDisplayName))
                }
              }}
              autoFocus
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="signup-handle-input">Handle</Label>
            <Input
              id="signup-handle-input"
              placeholder="mrbob"
              value={username}
              onChange={(event) => {
                setHasCustomizedHandle(true)
                setUsername(formatHandleValue(event.target.value))
              }}
            />
          </div>
        </div>
        <div className="l-new mt-8">
          <button type="submit" className="l-go" disabled={!displayName.trim()}>
            {t('Continue')}
          </button>
        </div>
      </form>
    )
  }

  if (step === 'photo') {
    return (
      <div className="animate-in fade-in duration-300">
        <BackArrow onClick={() => setStep('identity')} />
        <h2 className="l-title">Welcome, {displayName.trim()}</h2>
        <p className="mt-1 text-muted-foreground">Add a photo so people recognize you.</p>
        <Uploader
          beforeUpload={ensureSignupAccountReady}
          onUploadSuccess={onAvatarUploadSuccess}
          onUploadStart={() => setUploadingAvatar(true)}
          onUploadEnd={() => setUploadingAvatar(false)}
          className="mt-8 flex cursor-pointer items-center gap-6"
        >
          <img
            src={avatar || generatedAvatar}
            alt=""
            className="size-28 rounded-full object-cover"
          />
          <span className="q-word">
            {uploadingAvatar || isPreparingAccount
              ? t('Uploading', { defaultValue: 'Uploading' })
              : t('Choose a photo', { defaultValue: 'Choose a photo' })}
          </span>
        </Uploader>
        <div className="l-new mt-8">
          <button
            type="button"
            className="l-go"
            disabled={uploadingAvatar || isPreparingAccount}
            onClick={() => setStep('bio')}
          >
            {avatar ? t('Continue') : t('Skip for now', { defaultValue: 'Skip for now' })}
          </button>
        </div>
      </div>
    )
  }

  if (step === 'bio') {
    return (
      <div className="animate-in fade-in duration-300">
        <BackArrow onClick={() => setStep('photo')} />
        <h2 className="l-title">Say something about yourself</h2>
        <p className="mt-1 text-muted-foreground">A line or two is plenty.</p>
        <div className="mt-8 grid gap-2">
          <Label htmlFor="signup-about-textarea">About you</Label>
          <Textarea
            id="signup-about-textarea"
            className="h-28 resize-none"
            value={about}
            onChange={(event) => setAbout(event.target.value)}
          />
        </div>
        <div className="mt-6">
          <LightningAddressField
            id="signup-lightning-input"
            value={lightning}
            onChange={setLightning}
          />
        </div>
        <div className="l-new mt-8">
          <button
            type="button"
            className="l-go"
            disabled={!!lightning.trim() && !normalizeLightningAddress(lightning)}
            onClick={() => setStep('interests')}
          >
            {about.trim() || lightning.trim()
              ? t('Continue')
              : t('Skip for now', { defaultValue: 'Skip for now' })}
          </button>
        </div>
      </div>
    )
  }

  if (step === 'interests') {
    return (
      <div className="animate-in fade-in duration-300">
        <BackArrow onClick={() => setStep('bio')} />
        <h2 className="l-title">What do you want to read about?</h2>
        <p className="mt-1 text-muted-foreground" role="status">
          {selectedInterests.length < 3
            ? `Pick ${3 - selectedInterests.length} ${selectedInterests.length === 0 ? 'or more' : 'more'}.`
            : `${selectedInterests.length} picked.`}
        </p>
        <div className="q-topics mt-6">
          {INTEREST_CATEGORIES.map((interest) => (
            <button
              key={interest.id}
              type="button"
              aria-pressed={selectedInterests.includes(interest.id)}
              onClick={() => toggleInterest(interest.id)}
            >
              {interest.label}
            </button>
          ))}
        </div>
        <div className="l-new mt-8">
          <button
            type="button"
            className="l-go"
            onClick={() => void finishOnboarding()}
            disabled={selectedInterests.length < 3}
          >
            {t('Continue')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <MakingFeed
      topics={INTEREST_CATEGORIES.filter(({ id }) => selectedInterests.includes(id)).map(
        ({ label }) => label
      )}
    />
  )
}

/** One ring reaches the halo per beat (--beat in login.css), and one topic lights up with it. */
const BEAT_MS = 800

function MakingFeed({ topics }: { topics: string[] }) {
  const [lit, setLit] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setLit((current) => current + 1), BEAT_MS)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="animate-in fade-in duration-300">
      <h2 className="l-title" role="status">
        Making your first feed
      </h2>
      <div className="l-making" aria-hidden>
        {topics.map((topic, index) => (
          <span key={topic} data-lit={lit % topics.length === index}>
            {topic}
          </span>
        ))}
      </div>
    </div>
  )
}
