import '@/styles/login.css'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { persistStoredFeedInfo, upsertStoredCustomFeed } from '@/lib/feed-sync'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import SignupProfile, { createSignupKeys, TSignupProfileResult, TSignupKeys } from './SignupProfile'

type ProfileData = { displayName: string; username: string }

export default function SignupOnboarding({
  back,
  onComplete,
  onMaking
}: {
  back: () => void
  onComplete: () => void
  onMaking?: (making: boolean) => void
}) {
  const [signupKeys] = useState<TSignupKeys>(createSignupKeys)
  const [generatedKeys, setGeneratedKeys] = useState<{ nsec: string; npub: string } | null>(null)
  const [profileData, setProfileData] = useState<ProfileData>({ displayName: '', username: '' })

  if (!generatedKeys) {
    return (
      <SignupProfile
        back={back}
        signupKeys={signupKeys}
        onMaking={onMaking}
        onProfileComplete={async ({
          pubkey,
          keys,
          profile,
          interestsFeed
        }: TSignupProfileResult) => {
          try {
            upsertStoredCustomFeed(interestsFeed, pubkey)

            persistStoredFeedInfo({ feedType: 'following' }, pubkey)
          } catch (error) {
            console.error('Failed to finish onboarding feed setup:', error)
          } finally {
            setGeneratedKeys(keys)
            setProfileData(profile)
          }
        }}
      />
    )
  }

  return <KeysDisplay keys={generatedKeys} profile={profileData} onComplete={onComplete} />
}

export function KeysDisplay({
  keys,
  profile,
  onComplete
}: {
  keys: { nsec: string; npub: string }
  profile: ProfileData
  onComplete: () => void
}) {
  const { t } = useTranslation()
  const [nsecRevealed, setNsecRevealed] = useState(false)
  const [hasInteracted, setHasInteracted] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      const text = `Account ID:\n${keys.npub}\n\nPrivate Key (nsec):\n${keys.nsec}`
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setHasInteracted(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (error) {
      console.error('Failed to copy keys:', error)
      setHasInteracted(true)
    }
  }

  const handleDownload = () => {
    const content = `Nostr Account Information
========================

Display Name: ${profile.displayName || 'Not set'}
Handle: ${profile.username ? '@' + profile.username : 'Not set'}

Account ID (your public key, safe to share):
${keys.npub}

Private Key (nsec):
${keys.nsec}

⚠️ IMPORTANT: Keep your private key (nsec) safe and NEVER share it with anyone!
Your private key is the only way to access your account. If you lose it, you lose access forever.
To log in again, add it to a Nostr browser extension or signer app. Never paste it into a website.
`
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'nostr-keys.txt'
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()

    setTimeout(() => {
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    }, 100)

    setHasInteracted(true)
  }

  return (
    <div className="animate-in fade-in duration-300">
      <h2 className="l-title">Save your private key</h2>
      <p className="mt-3">
        It is the only way back into your account. Nobody can reset it, so keep a copy somewhere
        safe and never share it. To log in again later, add it to a browser extension or signer app.
      </p>
      <div className="mt-8 grid gap-6">
        <div className="grid gap-2">
          <Label htmlFor="nsec-input">Private key</Label>
          <Input
            id="nsec-input"
            type={nsecRevealed ? 'text' : 'password'}
            value={keys.nsec}
            readOnly
          />
          <button
            type="button"
            className="q-word justify-self-start"
            onClick={() => setNsecRevealed(!nsecRevealed)}
          >
            {nsecRevealed ? 'Hide it' : 'Show it'}
          </button>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="npub-input">Account ID, safe to share</Label>
          <Input id="npub-input" value={keys.npub} readOnly />
        </div>
      </div>
      <div className="q-row mt-8">
        <button type="button" className="l-go" onClick={handleDownload}>
          {t('Download')}
        </button>
        <button type="button" className="q-word" onClick={handleCopy}>
          {copied ? t('Copied!') : t('Copy')}
        </button>
        {hasInteracted && (
          <button type="button" className="q-word" onClick={onComplete}>
            {t("I've saved it", { defaultValue: "I've saved it" })}
          </button>
        )}
      </div>
    </div>
  )
}
