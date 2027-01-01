import { IconArrowRotateClockwise } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowRotateClockwise'
import { IconSquareBehindSquare1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconSquareBehindSquare1'
import BackArrow from '@/components/BackArrow'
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
      onSubmit={(e) => {
        e.preventDefault()
        handleLogin()
      }}
    >
      <BackArrow onClick={back} />
      <h2 className="l-title">
        {t('Your new private key', { defaultValue: 'Your new private key' })}
      </h2>
      <p className="mt-3">
        {t(
          'This is a private key. Do not share it with anyone. Keep it safe and secure. You will not be able to recover it if you lose it.'
        )}{' '}
        {t('To log in again later, add it to a browser extension or signer app.', {
          defaultValue: 'To log in again later, add it to a browser extension or signer app.'
        })}
      </p>
      <div className="mt-7 grid gap-2">
        <Label htmlFor="new-nsec">{t('Private key', { defaultValue: 'Private key' })}</Label>
        <Input id="new-nsec" value={nsec} readOnly />
        <div className="l-new">
          <button
            type="button"
            className="l-small"
            onClick={() => {
              navigator.clipboard.writeText(nsec)
              setCopied(true)
              setTimeout(() => setCopied(false), 2000)
            }}
          >
            <IconSquareBehindSquare1 size={19} />
            {copied ? t('Copied!') : t('Copy')}
          </button>
          <button type="button" className="l-small" onClick={() => setNsec(generateNsec())}>
            <IconArrowRotateClockwise size={19} />
            {t('Make another', { defaultValue: 'Make another' })}
          </button>
        </div>
      </div>
      <div className="mt-5 grid gap-2">
        <Label htmlFor="password-input" className="block first-letter:uppercase">
          {t('password')}
        </Label>
        <Input
          id="password-input"
          type="password"
          placeholder={t('optional: encrypt nsec')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div className="l-new mt-7">
        <button type="submit" className="l-go">
          {t('Start with this key', { defaultValue: 'Start with this key' })}
        </button>
      </div>
    </form>
  )
}

function generateNsec() {
  const sk = generateSecretKey()
  return nsecEncode(sk)
}
