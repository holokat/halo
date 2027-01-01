import RelayIcon from '@/components/RelayIcon'
import { RemoveButton, SettingsSection } from '@/components/Settings'
import { toRelay } from '@/lib/link'
import { SecondaryPageLink } from '@/PageManager'
import { normalizeUrl, simplifyUrl } from '@/lib/url'
import { useNostr } from '@/providers/NostrProvider'
import { TMailboxRelay } from '@/types'
import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import NewMailboxRelayInput from './NewMailboxRelayInput'
import RelayCountWarning from './RelayCountWarning'
import FollowsRelayRecommendations from './FollowsRelayRecommendations'
import InboxRelayRecommendations from './InboxRelayRecommendations'
import { createInboxRelayListDraftEvent, createRelayListDraftEvent } from '@/lib/draft-event'
import RelayTutorialDialog from '../RelayTutorialDialog'
import RelayHealthBadge from '../RelayHealthBadge'

const MAX_INBOX_RELAYS = 3

export type TMailboxSettingSaveState = {
  save: () => void
  canSave: boolean
  isSaving: boolean
}

export default function MailboxSetting({
  onSaveStateChange
}: {
  onSaveStateChange?: (state: TMailboxSettingSaveState) => void
}) {
  const { t } = useTranslation()
  const {
    pubkey,
    relayList,
    inboxRelayUrls,
    publish,
    updateInboxRelayEvent,
    updateRelayListEvent
  } = useNostr()
  const [relays, setRelays] = useState<TMailboxRelay[]>([])
  const [inboxRelays, setInboxRelays] = useState<string[]>([])
  const [hasRelayChange, setHasRelayChange] = useState(false)
  const [hasInboxRelayChange, setHasInboxRelayChange] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!relayList) return

    setRelays(relayList.originalRelays)
    setHasRelayChange(false)
  }, [relayList])

  useEffect(() => {
    setInboxRelays(inboxRelayUrls)
    setHasInboxRelayChange(false)
  }, [inboxRelayUrls])

  const readRelays = useMemo(() => relays.filter((relay) => relay.scope !== 'write'), [relays])
  const publishRelays = useMemo(() => relays.filter((relay) => relay.scope !== 'read'), [relays])

  const hasChange = hasRelayChange || hasInboxRelayChange

  const markRelayDirty = () => {
    setHasRelayChange(true)
  }

  const markInboxRelayDirty = () => {
    setHasInboxRelayChange(true)
  }

  const changeRelayScope = (url: string, scope: TMailboxRelay['scope']) => {
    setRelays((prev) => prev.map((relay) => (relay.url === url ? { ...relay, scope } : relay)))
    markRelayDirty()
  }

  const addRelayToScope = (url: string, scope: 'read' | 'write') => {
    if (url === '') return null

    const normalizedUrl = normalizeUrl(url)
    if (!normalizedUrl) {
      return t('Invalid relay URL')
    }

    const existingRelay = relays.find((relay) => relay.url === normalizedUrl)
    if (!existingRelay) {
      setRelays([...relays, { url: normalizedUrl, scope }])
      markRelayDirty()
      return null
    }

    const alreadyIncluded =
      (scope === 'read' && existingRelay.scope !== 'write') ||
      (scope === 'write' && existingRelay.scope !== 'read')

    if (alreadyIncluded) {
      return t('Relay already exists')
    }

    changeRelayScope(normalizedUrl, 'both')
    return null
  }

  const removeRelayFromScope = (url: string, scope: 'read' | 'write') => {
    setRelays((prev) =>
      prev.flatMap((relay) => {
        if (relay.url !== url) return [relay]

        if (scope === 'read') {
          if (relay.scope === 'read') return []
          if (relay.scope === 'both') return [{ ...relay, scope: 'write' }]
        }

        if (scope === 'write') {
          if (relay.scope === 'write') return []
          if (relay.scope === 'both') return [{ ...relay, scope: 'read' }]
        }

        return [relay]
      })
    )
    markRelayDirty()
  }

  const addInboxRelay = (url: string) => {
    if (url === '') return null

    if (inboxRelays.length >= MAX_INBOX_RELAYS) {
      return t('You can publish up to 3 inbox relays.')
    }

    const normalizedUrl = normalizeUrl(url)
    if (!normalizedUrl) {
      return t('Invalid relay URL')
    }

    if (inboxRelays.includes(normalizedUrl)) {
      return t('Relay already exists')
    }

    setInboxRelays((prev) => [...prev, normalizedUrl])
    markInboxRelayDirty()
    return null
  }

  const removeInboxRelay = (url: string) => {
    setInboxRelays((prev) => prev.filter((relayUrl) => relayUrl !== url))
    markInboxRelayDirty()
  }

  const replaceInboxRelays = (urls: string[]) => {
    const nextInboxRelays = Array.from(
      new Set(urls.map((url) => normalizeUrl(url)).filter(Boolean))
    ).slice(0, MAX_INBOX_RELAYS)

    setInboxRelays(nextInboxRelays)
    markInboxRelayDirty()
  }

  const saveRelays = useCallback(async () => {
    if (!pubkey || !relayList || isSaving || !hasChange) return
    if (readRelays.length === 0) {
      toast.error(t('Add at least one feed relay before saving.'))
      return
    }
    if (inboxRelays.length === 0) {
      toast.error(t('Add at least one inbox relay before saving.'))
      return
    }

    try {
      setIsSaving(true)

      if (hasRelayChange) {
        const relayListEvent = await publish(createRelayListDraftEvent(relays))
        await updateRelayListEvent(relayListEvent)
      }

      if (hasInboxRelayChange) {
        const inboxRelayEvent = await publish(createInboxRelayListDraftEvent(inboxRelays))
        await updateInboxRelayEvent(inboxRelayEvent)
      }

      setHasRelayChange(false)
      setHasInboxRelayChange(false)
      toast.success(t('Network settings saved'))
    } catch (error) {
      console.error('Failed to save network settings:', error)
      toast.error(t('Failed to save network settings'))
    } finally {
      setIsSaving(false)
    }
  }, [
    pubkey,
    relayList,
    isSaving,
    hasChange,
    relays,
    publish,
    readRelays,
    inboxRelays,
    hasRelayChange,
    hasInboxRelayChange,
    updateInboxRelayEvent,
    updateRelayListEvent,
    t
  ])

  useEffect(() => {
    onSaveStateChange?.({
      save: saveRelays,
      canSave:
        !!pubkey &&
        !!relayList &&
        hasChange &&
        !isSaving &&
        readRelays.length > 0 &&
        inboxRelays.length > 0,
      isSaving
    })
  }, [
    onSaveStateChange,
    saveRelays,
    pubkey,
    relayList,
    hasChange,
    isSaving,
    readRelays.length,
    inboxRelays.length
  ])

  if (!relayList) {
    return null
  }

  const lines = (role: 'read' | 'write') => (
    <SettingsSection title={role === 'read' ? t('Feeds') : t('Posting')}>
      {(role === 'read' ? readRelays : publishRelays).map((relay) => (
        <RelayLine
          key={relay.url}
          url={relay.url}
          onRemove={() => removeRelayFromScope(relay.url, role)}
        >
          {relay.scope !== 'both' && (
            <button
              type="button"
              className="q-w"
              onClick={() => changeRelayScope(relay.url, 'both')}
            >
              {role === 'read' ? t('Also use for posting') : t('Also use for feeds')}
            </button>
          )}
        </RelayLine>
      ))}
      <NewMailboxRelayInput
        saveNewMailboxRelay={(url) => addRelayToScope(url, role)}
        placeholder={role === 'read' ? t('Add feed relay') : t('Add posting relay')}
        addLabel={t('Add')}
      />
    </SettingsSection>
  )

  return (
    <>
      <p className="mt-6 text-muted-foreground">
        {t('Other Nostr apps can see these, so people can find your notes.', {
          defaultValue: 'Other Nostr apps can see these, so people can find your notes.'
        })}{' '}
        <RelayTutorialDialog>
          <button type="button" className="q-word">
            {t("What's a relay?")}
          </button>
        </RelayTutorialDialog>
      </p>
      <RelayCountWarning relays={relays} />
      {lines('read')}
      {lines('write')}

      <SettingsSection title={t('Message delivery')}>
        <p className="s-intro">
          {t(
            'These inbox relays are published so other Nostr apps know where to deliver private events.'
          )}
        </p>
        {inboxRelays.map((url) => (
          <RelayLine key={url} url={url} onRemove={() => removeInboxRelay(url)}>
            <RelayHealthBadge url={url} />
          </RelayLine>
        ))}
        <NewMailboxRelayInput
          saveNewMailboxRelay={addInboxRelay}
          placeholder={t('Add inbox relay')}
          addLabel={t('Add')}
        />
        <InboxRelayRecommendations
          existingRelayUrls={inboxRelays}
          onAddRelay={(url) => {
            const error = addInboxRelay(url)
            if (error) {
              toast.error(error)
            }
          }}
          onAutoPickRelayUrls={replaceInboxRelays}
        />
      </SettingsSection>

      <SettingsSection title={t('Suggestions from people you follow')}>
        <FollowsRelayRecommendations
          existingRelayUrls={readRelays.map((relay) => relay.url)}
          onAddRelay={(url) => {
            addRelayToScope(url, 'read')
          }}
          hideHeader
        />
      </SettingsSection>
    </>
  )
}

function RelayLine({
  url,
  onRemove,
  children
}: {
  url: string
  onRemove: () => void
  children?: ReactNode
}) {
  const { t } = useTranslation()

  return (
    <div className="q-line">
      <SecondaryPageLink to={toRelay(url)} className="s-relay">
        <RelayIcon url={url} className="size-8" />
        <span>{simplifyUrl(url)}</span>
      </SecondaryPageLink>
      <div className="q-row">
        {children}
        <RemoveButton name={simplifyUrl(url)} onClick={onRemove} />
      </div>
    </div>
  )
}
