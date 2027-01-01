import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function NewMailboxRelayInput({
  saveNewMailboxRelay,
  placeholder,
  addLabel
}: {
  saveNewMailboxRelay: (url: string) => string | null
  placeholder?: string
  addLabel?: string
}) {
  const { t } = useTranslation()
  const [newRelayUrl, setNewRelayUrl] = useState('')
  const [newRelayUrlError, setNewRelayUrlError] = useState<string | null>(null)

  const save = () => {
    const error = saveNewMailboxRelay(newRelayUrl.trim())
    if (error) {
      setNewRelayUrlError(error)
    } else {
      setNewRelayUrl('')
    }
  }

  const handleRelayUrlInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      save()
    }
  }

  const handleRelayUrlInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.trimStart().replace(/^(wss?|https?):\/\//i, '')

    setNewRelayUrl(cleaned)
    setNewRelayUrlError(null)
  }

  return (
    <div className="mt-2">
      <div className="flex gap-3">
        <Input
          className={newRelayUrlError ? 'text-destructive' : ''}
          placeholder={placeholder ?? 'relay.example.com'}
          aria-label={placeholder ?? t('Relay address', { defaultValue: 'Relay address' })}
          aria-invalid={!!newRelayUrlError}
          value={newRelayUrl}
          onKeyDown={handleRelayUrlInputKeyDown}
          onChange={handleRelayUrlInputChange}
        />
        <Button variant="secondary" onClick={save}>
          {addLabel ?? t('Add')}
        </Button>
      </div>
      {newRelayUrlError && (
        <div className="mt-2 text-destructive" role="alert">
          {newRelayUrlError}
        </div>
      )}
    </div>
  )
}
