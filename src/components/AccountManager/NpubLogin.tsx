import BackArrow from '@/components/BackArrow'
import { Input } from '@/components/ui/input'
import { useNostr } from '@/providers/NostrProvider'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function NpubLogin({
  back,
  onLoginSuccess
}: {
  back: () => void
  onLoginSuccess: () => void
}) {
  const { t } = useTranslation()
  const { npubLogin } = useNostr()
  const [pending, setPending] = useState(false)
  const [npubInput, setNpubInput] = useState('')
  const [errMsg, setErrMsg] = useState<string | null>(null)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNpubInput(e.target.value)
    setErrMsg(null)
  }

  const handleLogin = () => {
    if (npubInput === '') return

    setPending(true)
    npubLogin(npubInput)
      .then(() => onLoginSuccess())
      .catch((err) => setErrMsg(err.message))
      .finally(() => setPending(false))
  }

  return (
    <div>
      <BackArrow onClick={back} />
      <h2 className="l-title">
        {t('Account ID, read only', { defaultValue: 'Account ID, read only' })}
      </h2>
      <div className="mt-6 space-y-1">
        <Input
          placeholder="npub..."
          value={npubInput}
          onChange={handleInputChange}
          aria-invalid={!!errMsg}
        />
        {errMsg && (
          <div className="text-destructive" role="alert">
            {errMsg}
          </div>
        )}
      </div>
      <div className="q-row">
        <button type="button" className="l-go" onClick={handleLogin} disabled={pending}>
          {t('Login')}
        </button>
      </div>
    </div>
  )
}
