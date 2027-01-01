import { IconAt } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconAt'
import { IconBell } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBell'
import { IconBellOff } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBellOff'
import { IconBubble3 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBubble3'
import { IconEyeOpen } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconEyeOpen'
import { IconEyeSlash } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconEyeSlash'
import { IconGlobe } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconGlobe'
import { IconHashtag } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconHashtag'
import { IconImages1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconImages1'
import { IconLock } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconLock'
import { IconMute } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconMute'
import { IconPlay } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPlay'
import { IconShieldCheck } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconShieldCheck'
import {
  SettingChip,
  SettingsEmpty,
  RemoveButton,
  type TSettingIcon,
  SettingRow,
  SettingsLayout,
  SettingsSection,
  SettingSwitch
} from '@/components/Settings'
import TrustRings from '@/components/Settings/TrustRings'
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
            <TrustRings level={trustLevel} onChange={updateTrustLevel} />
            {trustLevel > 0 && (
              <SettingSwitch
                id="hide-untrusted-notifications"
                icon={IconBell}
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
              icon={IconAt}
              label={t('Hide content mentioning muted users')}
              checked={!!hideContentMentioningMutedUsers}
              onChange={(hide) => setHideContentMentioningMutedUsers?.(hide)}
            />
            <SettingSwitch
              id="always-hide-muted-notes"
              icon={IconEyeSlash}
              label={t('Always hide muted notes')}
              about={t('Completely hide notes from muted users, even in reposts')}
              checked={!!alwaysHideMutedNotes}
              onChange={(hide) => setAlwaysHideMutedNotes?.(hide)}
            />
            <SettingSwitch
              id="hide-notifications-from-muted-users"
              icon={IconBellOff}
              label={t('Hide notifications from muted users')}
              checked={!!hideNotificationsFromMutedUsers}
              onChange={(hide) => setHideNotificationsFromMutedUsers?.(hide)}
            />
            <SecondaryPageLink to={toMuteList()} className="s-act">
              <IconMute />
              <span>{t('See everyone you muted', { defaultValue: 'See everyone you muted' })}</span>
            </SecondaryPageLink>
          </SettingsSection>

          <SettingsSection title={t('Spam Filters', { defaultValue: 'Spam filters' })}>
            <SettingSwitch
              id="hide-likely-spam-replies"
              icon={IconShieldCheck}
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
                        className="s-act"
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
              icon={IconHashtag}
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
              icon={IconAt}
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
              icon={IconImages1}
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
              icon={IconPlay}
              label={t('Autoplay')}
              about={t('Enable video autoplay on this device')}
              checked={autoplay}
              onChange={setAutoplay}
            />
            <SettingSwitch
              id="show-nsfw"
              icon={IconEyeOpen}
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
  icon,
  label,
  about,
  value,
  onChange
}: {
  id: string
  icon: TSettingIcon
  label: string
  about: string
  value: number
  onChange: (value: number) => void
}) {
  const { t } = useTranslation()

  return (
    <SettingRow id={id} icon={icon} label={label} about={about} stack>
      <div className="s-slide">
        <Slider
          id={id}
          aria-label={label}
          aria-valuetext={about}
          className="py-3"
          min={0}
          max={10}
          step={1}
          value={[value]}
          onValueChange={([next]) => onChange(next)}
        />
        <b aria-hidden>{value || t('Off', { defaultValue: 'Off' })}</b>
      </div>
    </SettingRow>
  )
}

/** A line to add something, then everything added so far. */
function MutedList({
  intro,
  placeholder,
  icon,
  empty,
  onAdd,
  children
}: {
  intro?: string
  placeholder: string
  icon: TSettingIcon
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
    <SettingsSection>
      {intro && <p className="s-intro">{intro}</p>}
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
      {empty ? <SettingsEmpty icon={icon}>{empty}</SettingsEmpty> : children}
    </SettingsSection>
  )
}

/** A muted word or hashtag. The globe says whether other apps can see that you muted it. */
function MutedChip({
  name,
  isPublic,
  onMakePublic,
  onRemove
}: {
  name: string
  isPublic: boolean
  onMakePublic: () => void
  onRemove: () => void
}) {
  const { t } = useTranslation()
  const label = isPublic ? t('Public', { defaultValue: 'Public' }) : t('Make public')

  return (
    <SettingChip
      name={name}
      onRemove={onRemove}
      extra={
        <button
          type="button"
          className="s-remove"
          data-on={isPublic}
          aria-pressed={isPublic}
          aria-label={`${label}: ${name}`}
          title={label}
          disabled={isPublic}
          onClick={onMakePublic}
        >
          {isPublic ? <IconGlobe /> : <IconLock />}
        </button>
      }
    >
      {name}
    </SettingChip>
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
      icon={IconMute}
      empty={mutedWords.length === 0 && t('No muted words')}
      onAdd={addMutedWord}
    >
      <div className="s-chips">
        {mutedWords.map((word) => (
          <MutedChip
            key={word}
            name={word}
            isPublic={isMutedWordPublic(word)}
            onMakePublic={() => makeMutedWordPublic(word)}
            onRemove={() => removeMutedWord(word)}
          />
        ))}
      </div>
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
      icon={IconHashtag}
      empty={mutedTags.length === 0 && t('No muted hashtags')}
      onAdd={addMutedTag}
    >
      <div className="s-chips">
        {mutedTags.map((tag) => (
          <MutedChip
            key={tag}
            name={`#${tag}`}
            isPublic={isMutedTagPublic(tag)}
            onMakePublic={() => makeMutedTagPublic(tag)}
            onRemove={() => removeMutedTag(tag)}
          />
        ))}
      </div>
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
      icon={IconBubble3}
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
    <div className="q-line">
      <span className="line-clamp-2">
        {event?.content ? event.content.replace(/\n/g, ' ').trim() : eventId}
      </span>
      <RemoveButton onClick={onRemove} />
    </div>
  )
}
