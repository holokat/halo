import { RemoveButton } from '@/components/Settings'
import RelayIcon from '@/components/RelayIcon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { isWebsocketUrl, normalizeUrl, simplifyUrl } from '@/lib/url'
import { useFavoriteRelays } from '@/providers/FavoriteRelaysProvider'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function RelayUrls({ relaySetId }: { relaySetId: string }) {
  const { t } = useTranslation()
  const { relaySets, updateRelaySet } = useFavoriteRelays()
  const [newRelayUrl, setNewRelayUrl] = useState('')
  const [newRelayUrlError, setNewRelayUrlError] = useState<string | null>(null)
  const relaySet = useMemo(
    () => relaySets.find((r) => r.id === relaySetId),
    [relaySets, relaySetId]
  )

  if (!relaySet) return null

  const removeRelayUrl = (url: string) => {
    updateRelaySet({
      ...relaySet,
      relayUrls: relaySet.relayUrls.filter((u) => u !== url)
    })
  }

  const saveNewRelayUrl = () => {
    if (newRelayUrl === '') return
    const normalizedUrl = normalizeUrl(newRelayUrl)
    if (!normalizedUrl) {
      return setNewRelayUrlError(t('Invalid relay URL'))
    }
    if (relaySet.relayUrls.includes(normalizedUrl)) {
      return setNewRelayUrlError(t('Relay already exists'))
    }
    if (!isWebsocketUrl(normalizedUrl)) {
      return setNewRelayUrlError(t('invalid relay URL'))
    }
    const newRelayUrls = [...relaySet.relayUrls, normalizedUrl]
    updateRelaySet({ ...relaySet, relayUrls: newRelayUrls })
    setNewRelayUrl('')
  }

  const handleRelayUrlInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewRelayUrl(e.target.value)
    setNewRelayUrlError(null)
  }

  const handleRelayUrlInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      saveNewRelayUrl()
    }
  }

  return (
    <>
      <div>
        {relaySet.relayUrls.map((url, index) => (
          <RelayUrl key={index} url={url} onRemove={() => removeRelayUrl(url)} />
        ))}
      </div>
      <div className="mt-2 flex gap-3">
        <Input
          aria-invalid={!!newRelayUrlError}
          aria-label={t('Add a new relay')}
          placeholder={t('Add a new relay')}
          value={newRelayUrl}
          onKeyDown={handleRelayUrlInputKeyDown}
          onChange={handleRelayUrlInputChange}
          onBlur={saveNewRelayUrl}
        />
        <Button variant="secondary" onClick={saveNewRelayUrl}>
          {t('Add')}
        </Button>
      </div>
      {newRelayUrlError && (
        <div className="mt-2 text-destructive" role="alert">
          {newRelayUrlError}
        </div>
      )}
    </>
  )
}

function RelayUrl({ url, onRemove }: { url: string; onRemove: () => void }) {
  return (
    <div className="q-line">
      <span className="s-relay">
        <RelayIcon url={url} className="size-8" />
        <span>{simplifyUrl(url)}</span>
      </span>
      <RemoveButton name={simplifyUrl(url)} onClick={onRemove} />
    </div>
  )
}
