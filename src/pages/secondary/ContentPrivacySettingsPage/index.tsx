import {
  SettingChoice,
  SettingRow,
  SettingsLayout,
  SettingsSection,
  SettingSwitch
} from '@/components/Settings'
import Tabs from '@/components/Tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import UserAvatar from '@/components/UserAvatar'
import Username from '@/components/Username'
import { MEDIA_AUTO_LOAD_POLICY } from '@/constants'
import { useFetchEvent } from '@/hooks'
import { toMuteList } from '@/lib/link'
import { isSupportCheckConnectionType } from '@/lib/utils'
import { SecondaryPageLink } from '@/PageManager'
import { useContentPolicy } from '@/providers/ContentPolicyProvider'
import { useMuteList } from '@/providers/MuteListProvider'
import { useSpamFilter } from '@/providers/SpamFilterProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import { TMediaAutoLoadPolicy } from '@/types'
import { SelectValue } from '@radix-ui/react-select'
import { FormEvent, forwardRef, ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'

function getInitialTab() {
  const tab = new URLSearchParams(window.location.search).get('tab')
  if (tab === 'words' || tab === 'hashtags' || tab === 'threads') {
    return tab
  }
  return 'content'
}

const ContentPrivacySettingsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()
  const [activeTab, setActiveTab] = useState(getInitialTab)
  const {
    autoplay,
    setAutoplay,
    defaultShowNsfw,
    setDefaultShowNsfw,
    hideContentMentioningMutedUsers,
    setHideContentMentioningMutedUsers,
    alwaysHideMutedNotes,
    setAlwaysHideMutedNotes,
    hideNotificationsFromMutedUsers,
    setHideNotificationsFromMutedUsers,
    mediaAutoLoadPolicy,
    setMediaAutoLoadPolicy,
    maxHashtags,
    setMaxHashtags,
    maxMentions,
    setMaxMentions
  } = useContentPolicy()
  const {
    trustLevel,
    updateTrustLevel,
    hideUntrustedNotifications,
    updateHideUntrustedNotifications
  } = useUserTrust()
  const {
    enabled: spamFilterEnabled,
    markedPubkeys: spamMarkedPubkeys,
    markNotSpam,
    setEnabled: setSpamFilterEnabled
  } = useSpamFilter()

  const tabDefinitions = [
    { value: 'content', label: t('Content') },
    { value: 'words', label: t('Muted Words') },
    { value: 'hashtags', label: t('Muted Hashtags') },
    { value: 'threads', label: t('Muted Threads') }
  ]

  return (
    <SettingsLayout
      ref={ref}
      index={index}
      page="privacy"
      title={t('Privacy & safety', { defaultValue: 'Privacy & safety' })}
    >
      <Tabs tabs={tabDefinitions} value={activeTab} onTabChange={setActiveTab} />

      {activeTab === 'content' && (
        <>
          <SettingsSection title={t('Who can appear in your feed?')}>
            <SettingChoice
              label={
                [
                  t('Show notes from everyone on Nostr'),
                  t('Show notes from people you follow and people they follow'),
                  t('Show notes only from people you directly follow'),
                  t('Show only your own notes')
                ][trustLevel]
              }
              value={String(trustLevel)}
              onChange={(value) => updateTrustLevel(Number(value))}
              options={[
                { value: '0', label: t('Everyone') },
                { value: '1', label: t('Network') },
                { value: '2', label: t('Follows') },
                { value: '3', label: t('You') }
              ]}
            />
            {trustLevel > 0 && (
              <SettingSwitch
                id="hide-untrusted-notifications"
                label={t('Also filter notifications')}
                about={t('Hide notifications from people outside your network')}
                checked={hideUntrustedNotifications}
                onChange={updateHideUntrustedNotifications}
              />
            )}
          </SettingsSection>

          <SettingsSection title={t('Muted Users')}>
            <SettingSwitch
              id="hide-content-mentioning-muted-users"
              label={t('Hide content mentioning muted users')}
              checked={!!hideContentMentioningMutedUsers}
              onChange={(hide) => setHideContentMentioningMutedUsers?.(hide)}
            />
            <SettingSwitch
              id="always-hide-muted-notes"
              label={t('Always hide muted notes')}
              about={t('Completely hide notes from muted users, even in reposts')}
              checked={!!alwaysHideMutedNotes}
              onChange={(hide) => setAlwaysHideMutedNotes?.(hide)}
            />
            <SettingSwitch
              id="hide-notifications-from-muted-users"
              label={t('Hide notifications from muted users')}
              checked={!!hideNotificationsFromMutedUsers}
              onChange={(hide) => setHideNotificationsFromMutedUsers?.(hide)}
            />
            <SecondaryPageLink to={toMuteList()} className="q-word">
              {t('See everyone you muted', { defaultValue: 'See everyone you muted' })}
            </SecondaryPageLink>
          </SettingsSection>

          <SettingsSection title={t('Spam Filters', { defaultValue: 'Spam filters' })}>
            <SettingSwitch
              id="hide-likely-spam-replies"
              label={t('Hide likely spam', { defaultValue: 'Hide likely spam' })}
              about={t('SpamFilterScope', {
                defaultValue:
                  'Checks feeds, replies and notifications on this device. People you mark as spam stay hidden when this is off.'
              })}
              checked={spamFilterEnabled}
              onChange={setSpamFilterEnabled}
            />
            {spamMarkedPubkeys.size > 0 && (
              <SettingRow
                label={t('Marked spam authors', { defaultValue: 'Marked spam authors' })}
                stack
              >
                {[...spamMarkedPubkeys].map((markedPubkey) => {
                  const usernameId = `spam-author-${markedPubkey}`
                  const actionId = `show-spam-author-${markedPubkey}`
                  return (
                    <div key={markedPubkey} className="q-line">
                      <span className="flex items-center gap-3">
                        <UserAvatar userId={markedPubkey} size="small" className="shrink-0" />
                        <span id={usernameId} className="min-w-0 truncate">
                          <Username userId={markedPubkey} />
                        </span>
                      </span>
                      <button
                        id={actionId}
                        type="button"
                        className="q-w"
                        onClick={() => markNotSpam(markedPubkey)}
                        aria-labelledby={`${actionId} ${usernameId}`}
                      >
                        {t('Show again', { defaultValue: 'Show again' })}
                      </button>
                    </div>
                  )
                })}
              </SettingRow>
            )}
            <Threshold
              id="max-hashtags"
              label={t('Hide hashtag spam')}
              about={
                maxHashtags === 0
                  ? t('No hashtag filtering')
                  : t('Hide notes with {{count}} or more hashtags', { count: maxHashtags })
              }
              value={maxHashtags}
              onChange={setMaxHashtags}
            />
            <Threshold
              id="max-mentions"
              label={t('Hide mention spam')}
              about={
                maxMentions === 0
                  ? t('No mention filtering')
                  : t('Hide notes with {{count}} or more mentions', { count: maxMentions })
              }
              value={maxMentions}
              onChange={setMaxMentions}
            />
          </SettingsSection>

          <SettingsSection title={t('Media & Content')}>
            <SettingRow
              id="media-auto-load-policy"
              label={t('Auto-load media from')}
              about={
                {
                  [MEDIA_AUTO_LOAD_POLICY.ALWAYS]: t('Media will load automatically from everyone'),
                  [MEDIA_AUTO_LOAD_POLICY.WEB_OF_TRUST]: t(
                    'Media will load only from people you follow and people they follow'
                  ),
                  [MEDIA_AUTO_LOAD_POLICY.FOLLOWS_ONLY]: t(
                    'Media will load only from people you directly follow'
                  ),
                  [MEDIA_AUTO_LOAD_POLICY.WIFI_ONLY]: t(
                    'Media will load automatically only on Wi-Fi or ethernet connections'
                  ),
                  [MEDIA_AUTO_LOAD_POLICY.NEVER]: t(
                    'Media will never load automatically - click to load each image/video'
                  )
                }[mediaAutoLoadPolicy]
              }
            >
              <Select
                defaultValue="wifi-only"
                value={mediaAutoLoadPolicy}
                onValueChange={(value: TMediaAutoLoadPolicy) => setMediaAutoLoadPolicy(value)}
              >
                <SelectTrigger id="media-auto-load-policy" className="w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={MEDIA_AUTO_LOAD_POLICY.ALWAYS}>{t('Everyone')}</SelectItem>
                  <SelectItem value={MEDIA_AUTO_LOAD_POLICY.WEB_OF_TRUST}>
                    {t('People in my Web of Trust')}
                  </SelectItem>
                  <SelectItem value={MEDIA_AUTO_LOAD_POLICY.FOLLOWS_ONLY}>
                    {t('People I follow')}
                  </SelectItem>
                  {isSupportCheckConnectionType() && (
                    <SelectItem value={MEDIA_AUTO_LOAD_POLICY.WIFI_ONLY}>
                      {t('Wi-Fi only (everyone)')}
                    </SelectItem>
                  )}
                  <SelectItem value={MEDIA_AUTO_LOAD_POLICY.NEVER}>
                    {t('No one (click to load)')}
                  </SelectItem>
                </SelectContent>
              </Select>
            </SettingRow>
            <SettingSwitch
              id="autoplay"
              label={t('Autoplay')}
              about={t('Enable video autoplay on this device')}
              checked={autoplay}
              onChange={setAutoplay}
            />
            <SettingSwitch
              id="show-nsfw"
              label={t('Show NSFW content by default')}
              checked={defaultShowNsfw}
              onChange={setDefaultShowNsfw}
            />
          </SettingsSection>
        </>
      )}

      {activeTab === 'words' && <MutedWordsTab />}
      {activeTab === 'hashtags' && <MutedHashtagsTab />}
      {activeTab === 'threads' && <MutedThreadsTab />}
    </SettingsLayout>
  )
})
ContentPrivacySettingsPage.displayName = 'ContentPrivacySettingsPage'
export default ContentPrivacySettingsPage

function Threshold({
  id,
  label,
  about,
  value,
  onChange
}: {
  id: string
  label: string
  about: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <SettingRow id={id} label={label} about={about} stack>
      <Slider
        id={id}
        aria-label={label}
        aria-valuetext={about}
        className="max-w-sm py-3"
        min={0}
        max={10}
        step={1}
        value={[value]}
        onValueChange={([next]) => onChange(next)}
      />
    </SettingRow>
  )
}

/** A line to add something, then everything added so far. */
function MutedList({
  intro,
  placeholder,
  empty,
  onAdd,
  children
}: {
  intro?: string
  placeholder: string
  empty?: string | false
  onAdd: (value: string) => void
  children: ReactNode
}) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!value.trim()) return
    onAdd(value.trim())
    setValue('')
  }

  return (
    <div className="q-set">
      {intro && <p className="mb-4 text-muted-foreground">{intro}</p>}
      <form className="flex gap-3" onSubmit={submit}>
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
        />
        <Button type="submit" disabled={!value.trim()}>
          {t('Mute')}
        </Button>
      </form>
      <div className="mt-3">
        {children}
        {empty && <div className="q-end">{empty}</div>}
      </div>
    </div>
  )
}

function MutedLine({
  children,
  isPublic,
  onMakePublic,
  onRemove
}: {
  children: ReactNode
  isPublic?: boolean
  onMakePublic?: () => void
  onRemove: () => void
}) {
  const { t } = useTranslation()

  return (
    <div className="q-line">
      <span>{children}</span>
      <div className="q-row">
        {onMakePublic &&
          (isPublic ? (
            <span className="text-muted-foreground">{t('Public', { defaultValue: 'Public' })}</span>
          ) : (
            <button type="button" className="q-w" onClick={onMakePublic}>
              {t('Make public')}
            </button>
          ))}
        <button type="button" className="q-w" onClick={onRemove}>
          {t('Remove')}
        </button>
      </div>
    </div>
  )
}

function MutedWordsTab() {
  const { t } = useTranslation()
  const { getMutedWords, addMutedWord, removeMutedWord, isMutedWordPublic, makeMutedWordPublic } =
    useMuteList()
  const mutedWords = getMutedWords()

  return (
    <MutedList
      intro={t('Muted words are private on Halo by default.')}
      placeholder={t('Add muted word...')}
      empty={mutedWords.length === 0 && t('No muted words')}
      onAdd={addMutedWord}
    >
      {mutedWords.map((word) => (
        <MutedLine
          key={word}
          isPublic={isMutedWordPublic(word)}
          onMakePublic={() => makeMutedWordPublic(word)}
          onRemove={() => removeMutedWord(word)}
        >
          {word}
        </MutedLine>
      ))}
    </MutedList>
  )
}

function MutedHashtagsTab() {
  const { t } = useTranslation()
  const { getMutedTags, addMutedTag, removeMutedTag, isMutedTagPublic, makeMutedTagPublic } =
    useMuteList()
  const mutedTags = getMutedTags()

  return (
    <MutedList
      intro={t('Muted hashtags are private on Halo by default.')}
      placeholder={t('Add a hashtag', { defaultValue: 'Add a hashtag' })}
      empty={mutedTags.length === 0 && t('No muted hashtags')}
      onAdd={addMutedTag}
    >
      {mutedTags.map((tag) => (
        <MutedLine
          key={tag}
          isPublic={isMutedTagPublic(tag)}
          onMakePublic={() => makeMutedTagPublic(tag)}
          onRemove={() => removeMutedTag(tag)}
        >
          #{tag}
        </MutedLine>
      ))}
    </MutedList>
  )
}

function MutedThreadsTab() {
  const { t } = useTranslation()
  const { getMutedThreads, addMutedThread, removeMutedThread } = useMuteList()
  const mutedThreads = getMutedThreads()

  return (
    <MutedList
      placeholder={t('Add muted thread (event ID or note...)...')}
      empty={mutedThreads.length === 0 && t('No muted threads')}
      onAdd={addMutedThread}
    >
      {mutedThreads.map((thread) => (
        <MutedThreadItem key={thread} eventId={thread} onRemove={() => removeMutedThread(thread)} />
      ))}
    </MutedList>
  )
}

function MutedThreadItem({ eventId, onRemove }: { eventId: string; onRemove: () => void }) {
  const { event } = useFetchEvent(eventId)

  return (
    <MutedLine onRemove={onRemove}>
      <span className="line-clamp-2">
        {event?.content ? event.content.replace(/\n/g, ' ').trim() : eventId}
      </span>
    </MutedLine>
  )
}
