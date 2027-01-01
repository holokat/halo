import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useNostr } from '@/providers/NostrProvider'
import { generateSecretKey } from 'nostr-tools'
import { nsecEncode } from 'nostr-tools/nip19'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function GenerateNewAccount({
  back,
  onLoginSuccess
}: {
  back: () => void
  onLoginSuccess: () => void
}) {
  const { t } = useTranslation()
  const { startNewAccount } = useNostr()
  const [nsec, setNsec] = useState(generateNsec())
  const [copied, setCopied] = useState(false)
  const [password, setPassword] = useState('')

  const handleLogin = () => {
    startNewAccount(nsec, password).then(() => onLoginSuccess())
  }

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault()
        handleLogin()
      }}
    >
      <h2 className="q-title-sm">
        {t('Your new private key', { defaultValue: 'Your new private key' })}
      </h2>
      <p className="qr">
        {t(
          'This is a private key. Do not share it with anyone. Keep it safe and secure. You will not be able to recover it if you lose it.'
        )}{' '}
        {t('To log in again later, add it to a browser extension or signer app.', {
          defaultValue: 'To log in again later, add it to a browser extension or signer app.'
        })}
      </p>
      <div className="grid gap-2">
        <Label htmlFor="new-nsec">nsec</Label>
        <Input id="new-nsec" value={nsec} readOnly />
        <div className="q-row mt-0">
          <button
            type="button"
            className="q-word"
            onClick={() => {
              navigator.clipboard.writeText(nsec)
              setCopied(true)
              setTimeout(() => setCopied(false), 2000)
            }}
          >
            {copied ? t('Copied!') : t('Copy')}
          </button>
          <button type="button" className="q-w" onClick={() => setNsec(generateNsec())}>
            {t('Make another', { defaultValue: 'Make another' })}
          </button>
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password-input">{t('password')}</Label>
        <Input
          id="password-input"
          type="password"
          placeholder={t('optional: encrypt nsec')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div className="q-row">
        <button type="submit" className="q-act">
          {t('Start with this key', { defaultValue: 'Start with this key' })}
        </button>
        <button type="button" className="q-w" onClick={back}>
          {t('Back')}
        </button>
      </div>
    </form>
  )
}

function generateNsec() {
  const sk = generateSecretKey()
  return nsecEncode(sk)
}
