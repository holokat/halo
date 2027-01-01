import { IconServer } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconServer'
import { RemoveButton, SettingRow } from '@/components/Settings'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RECOMMENDED_BLOSSOM_SERVERS } from '@/constants'
import { createBlossomServerListDraftEvent } from '@/lib/draft-event'
import { getServersFromServerTags } from '@/lib/tag'
import { normalizeHttpUrl, simplifyUrl } from '@/lib/url'
import { useNostr } from '@/providers/NostrProvider'
import client from '@/services/client.service'
import { Event } from 'nostr-tools'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

export default function BlossomServerListSetting() {
  const { t } = useTranslation()
  const { pubkey, publish } = useNostr()
  const [blossomServerListEvent, setBlossomServerListEvent] = useState<Event | null>(null)
  const serverUrls = useMemo(() => {
    return getServersFromServerTags(blossomServerListEvent ? blossomServerListEvent.tags : [])
  }, [blossomServerListEvent])
  const [url, setUrl] = useState('')
  const [removingIndex, setRemovingIndex] = useState(-1)
  const [movingIndex, setMovingIndex] = useState(-1)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    const init = async () => {
      if (!pubkey) {
        setBlossomServerListEvent(null)
        return
      }
      const event = await client.fetchBlossomServerListEvent(pubkey)
      setBlossomServerListEvent(event)
    }
    init()
  }, [pubkey])

  const addBlossomUrl = async (url: string) => {
    if (!url || adding || removingIndex >= 0 || movingIndex >= 0) return
    setAdding(true)
    try {
      const draftEvent = createBlossomServerListDraftEvent([...serverUrls, url])
      const newEvent = await publish(draftEvent)
      await client.updateBlossomServerListEventCache(newEvent)
      setBlossomServerListEvent(newEvent)
      setUrl('')
    } catch (error) {
      console.error('Failed to add Blossom URL:', error)
    } finally {
      setAdding(false)
    }
  }

  const handleUrlInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      event.preventDefault()
      const normalizedUrl = normalizeHttpUrl(url.trim())
      if (!normalizedUrl) return
      addBlossomUrl(normalizedUrl)
    }
  }

  const removeBlossomUrl = async (idx: number) => {
    if (removingIndex >= 0 || adding || movingIndex >= 0) return
    setRemovingIndex(idx)
    try {
      const draftEvent = createBlossomServerListDraftEvent(serverUrls.filter((_, i) => i !== idx))
      const newEvent = await publish(draftEvent)
      await client.updateBlossomServerListEventCache(newEvent)
      setBlossomServerListEvent(newEvent)
    } catch (error) {
      console.error('Failed to remove Blossom URL:', error)
    } finally {
      setRemovingIndex(-1)
    }
  }

  const moveToTop = async (idx: number) => {
    if (removingIndex >= 0 || adding || movingIndex >= 0 || idx === 0) return
    setMovingIndex(idx)
    try {
      const newUrls = [serverUrls[idx], ...serverUrls.filter((_, i) => i !== idx)]
      const draftEvent = createBlossomServerListDraftEvent(newUrls)
      const newEvent = await publish(draftEvent)
      await client.updateBlossomServerListEventCache(newEvent)
      setBlossomServerListEvent(newEvent)
    } catch (error) {
      console.error('Failed to move Blossom URL to top:', error)
    } finally {
      setMovingIndex(-1)
    }
  }

  const busy = removingIndex >= 0 || adding || movingIndex >= 0

  return (
    <SettingRow
      icon={IconServer}
      label={t('Blossom server URLs')}
      about={
        serverUrls.length === 0
          ? t('You need to add at least one media server in order to upload media files.')
          : undefined
      }
      stack
    >
      {serverUrls.length === 0 && (
        <div className="s-acts mb-4">
          {RECOMMENDED_BLOSSOM_SERVERS.map((recommendedUrl) => (
            <button
              key={recommendedUrl}
              type="button"
              className="s-act"
              onClick={() => addBlossomUrl(recommendedUrl)}
              disabled={busy}
            >
              {t('Add {{name}}', {
                name: simplifyUrl(recommendedUrl),
                defaultValue: 'Add {{name}}'
              })}
            </button>
          ))}
        </div>
      )}
      {serverUrls.map((url, idx) => (
        <div key={url} className="q-line">
          <a href={url} target="_blank" rel="noopener noreferrer" className="hover:underline">
            {simplifyUrl(url)}
          </a>
          <div className="q-row">
            {idx > 0 ? (
              <button type="button" className="q-w" onClick={() => moveToTop(idx)} disabled={busy}>
                {movingIndex === idx
                  ? t('Moving', { defaultValue: 'Moving' })
                  : t('Use first', { defaultValue: 'Use first' })}
              </button>
            ) : (
              <span className="text-muted-foreground">
                {t('Used first', { defaultValue: 'Used first' })}
              </span>
            )}
            <RemoveButton
              name={simplifyUrl(url)}
              onClick={() => removeBlossomUrl(idx)}
              disabled={busy}
            />
          </div>
        </div>
      ))}
      <div className="mt-2 flex items-center gap-3">
        <Input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={t('Enter Blossom server URL')}
          aria-label={t('Enter Blossom server URL')}
          onKeyDown={handleUrlInputKeyDown}
        />
        <Button
          type="button"
          disabled={busy}
          onClick={() => {
            const normalizedUrl = normalizeHttpUrl(url.trim())
            if (!normalizedUrl) return
            addBlossomUrl(normalizedUrl)
          }}
        >
          {t('Add')}
        </Button>
      </div>
    </SettingRow>
  )
}
