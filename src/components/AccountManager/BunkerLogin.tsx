import { Input } from '@/components/ui/input'
import { useNostr } from '@/providers/NostrProvider'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function BunkerLogin({
  back,
  onLoginSuccess
}: {
  back: () => void
  onLoginSuccess: () => void
}) {
  const { t } = useTranslation()
  const { bunkerLogin } = useNostr()
  const [pending, setPending] = useState(false)
  const [bunkerInput, setBunkerInput] = useState('')
  const [errMsg, setErrMsg] = useState<string | null>(null)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBunkerInput(e.target.value)
    setErrMsg(null)
  }

  const handleLogin = () => {
    if (bunkerInput === '') return

    setPending(true)
    bunkerLogin(bunkerInput)
      .then(() => onLoginSuccess())
      .catch((err) => setErrMsg(err.message))
      .finally(() => setPending(false))
  }

  return (
    <>
      <div className="space-y-1">
        <Input
          placeholder="bunker://..."
          value={bunkerInput}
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
        <button type="button" className="q-act" onClick={handleLogin} disabled={pending}>
          {t('Login')}
        </button>
        <button type="button" className="q-w" onClick={back}>
          {t('Back')}
        </button>
      </div>
    </>
  )
}
