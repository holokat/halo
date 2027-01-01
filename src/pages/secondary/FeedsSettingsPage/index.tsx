import { IconBookmark } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBookmark'
import { IconCheckmark1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconCheckmark1'
import { IconHashtag } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconHashtag'
import { IconNewspaper } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconNewspaper'
import {
  RemoveButton,
  SettingAction,
  SettingChip,
  SettingsEmpty,
  SettingsLayout,
  SettingsSection,
  type TSettingIcon
} from '@/components/Settings'
import FollowsRelayRecommendations from '@/components/MailboxSetting/FollowsRelayRecommendations'
import RelayIcon from '@/components/RelayIcon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  createInterestsCustomFeed,
  getCustomFeedHashtags,
  INTERESTS_FEED_ID,
  normalizeCustomFeedHashtag
} from '@/lib/custom-feed'
import { isWebsocketUrl, normalizeUrl, simplifyUrl } from '@/lib/url'
import { useCustomFeeds } from '@/providers/CustomFeedsProvider'
import { useFavoriteRelays } from '@/providers/FavoriteRelaysProvider'
import { useFeed } from '@/providers/FeedProvider'
import { useNostr } from '@/providers/NostrProvider'
import { useNewsFeedSettings } from '@/providers/NewsFeedSettingsProvider'
import { FormEvent, forwardRef, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

const FeedsSettingsPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()
  const { pubkey, checkLogin } = useNostr()
  const { customFeeds, addCustomFeed, updateCustomFeed } = useCustomFeeds()
  const { favoriteRelays, addFavoriteRelays, deleteFavoriteRelays } = useFavoriteRelays()
  const { feedInfo, switchFeed } = useFeed()
  const { newsRelays, addNewsRelay, removeNewsRelay } = useNewsFeedSettings()
  const [newHashtag, setNewHashtag] = useState('')
  const [draftHashtags, setDraftHashtags] = useState<string[]>([])
  const [hashtagsError, setHashtagsError] = useState<string | null>(null)
  const [newNewsRelay, setNewNewsRelay] = useState('')
  const [newsRelayError, setNewsRelayError] = useState<string | null>(null)
  const [newBookmarkedRelay, setNewBookmarkedRelay] = useState('')
  const [bookmarkedRelayError, setBookmarkedRelayError] = useState<string | null>(null)

  const interestsFeed = useMemo(
    () => customFeeds.find((feed) => feed.id === INTERESTS_FEED_ID),
    [customFeeds]
  )
  const existingHashtags = useMemo(
    () => (interestsFeed ? getCustomFeedHashtags(interestsFeed) : []),
    [interestsFeed]
  )
  const hasInterestChanges = useMemo(
    () => JSON.stringify(draftHashtags) !== JSON.stringify(existingHashtags),
    [draftHashtags, existingHashtags]
  )

  useEffect(() => {
    setDraftHashtags(existingHashtags)
  }, [existingHashtags])

  const addHashtag = (event?: FormEvent) => {
    event?.preventDefault()

    const normalizedHashtag = normalizeCustomFeedHashtag(newHashtag)
    if (!normalizedHashtag) {
      setHashtagsError(t('Enter a hashtag to add', { defaultValue: 'Enter a hashtag to add' }))
      return
    }

    if (draftHashtags.includes(normalizedHashtag)) {
      setHashtagsError(
        t('That hashtag is already included', {
          defaultValue: 'That hashtag is already included'
        })
      )
      return
    }

    setDraftHashtags((current) => [...current, normalizedHashtag])
    setNewHashtag('')
    setHashtagsError(null)
  }

  const removeHashtag = (hashtag: string) => {
    setDraftHashtags((current) => current.filter((value) => value !== hashtag))
    setHashtagsError(null)
  }

  const handleSaveInterests = async () => {
    if (draftHashtags.length === 0) {
      setHashtagsError(
        t('Add at least one hashtag to keep the interests feed useful', {
          defaultValue: 'Add at least one hashtag to keep the interests feed useful'
        })
      )
      return
    }

    const nextFeed = createInterestsCustomFeed(draftHashtags)

    if (interestsFeed) {
      updateCustomFeed(nextFeed.id, nextFeed)
    } else {
      addCustomFeed(nextFeed)
    }

    if (feedInfo.feedType === 'custom' && feedInfo.id === nextFeed.id) {
      await switchFeed('custom', { customFeedId: nextFeed.id })
    }

    toast.success(
      interestsFeed
        ? t('Interests feed updated', { defaultValue: 'Interests feed updated' })
        : t('Interests feed created', { defaultValue: 'Interests feed created' })
    )
  }

  const handleAddNewsRelay = (event?: FormEvent) => {
    event?.preventDefault()

    const normalizedRelay = normalizeUrl(newNewsRelay)
    if (!normalizedRelay || !isWebsocketUrl(normalizedRelay)) {
      setNewsRelayError(t('Enter a valid relay URL', { defaultValue: 'Enter a valid relay URL' }))
      return
    }

    if (newsRelays.includes(normalizedRelay)) {
      setNewsRelayError(
        t('That relay is already included', { defaultValue: 'That relay is already included' })
      )
      return
    }

    addNewsRelay(normalizedRelay)
    setNewNewsRelay('')
    setNewsRelayError(null)
  }

  const handleRemoveNewsRelay = (relay: string) => {
    removeNewsRelay(relay)
    setNewsRelayError(null)
  }

  const handleAddBookmarkedRelay = async (event?: FormEvent) => {
    event?.preventDefault()

    const normalizedRelay = normalizeUrl(newBookmarkedRelay)
    if (!normalizedRelay || !isWebsocketUrl(normalizedRelay)) {
      setBookmarkedRelayError(
        t('Enter a valid relay URL', { defaultValue: 'Enter a valid relay URL' })
      )
      return
    }

    if (favoriteRelays.includes(normalizedRelay)) {
      setBookmarkedRelayError(
        t('That relay is already included', { defaultValue: 'That relay is already included' })
      )
      return
    }

    try {
      await addFavoriteRelays([normalizedRelay])
      setNewBookmarkedRelay('')
      setBookmarkedRelayError(null)
    } catch (error) {
      setBookmarkedRelayError(
        (error as Error)?.message ||
          t('Failed to save relay', { defaultValue: 'Failed to save relay' })
      )
    }
  }

  return (
    <SettingsLayout
      ref={ref}
      index={index}
      page="feeds"
      title={t('Specialist feeds', { defaultValue: 'Specialist feeds' })}
    >
      <SettingsSection title={t('Interests', { defaultValue: 'Interests' })}>
        <p className="s-intro">
          {t('Configure hashtags for the optional Interests feed.', {
            defaultValue: 'Configure hashtags for the optional Interests feed.'
          })}
        </p>
        <AddLine
          value={newHashtag}
          onChange={(value) => {
            setNewHashtag(value)
            setHashtagsError(null)
          }}
          placeholder="#technology"
          label={t('Add hashtag', { defaultValue: 'Add hashtag' })}
          error={hashtagsError}
          onSubmit={addHashtag}
        />
        {draftHashtags.length > 0 ? (
          <div className="s-chips">
            {draftHashtags.map((hashtag) => (
              <SettingChip
                key={hashtag}
                name={`#${hashtag}`}
                onRemove={() => removeHashtag(hashtag)}
              >
                #{hashtag}
              </SettingChip>
            ))}
          </div>
        ) : (
          <SettingsEmpty icon={IconHashtag}>
            {t('No hashtags yet. Add a few to shape the feed.', {
              defaultValue: 'No hashtags yet. Add a few to shape the feed.'
            })}
          </SettingsEmpty>
        )}
        {hasInterestChanges && draftHashtags.length > 0 && (
          <SettingAction
            className="mt-4"
            kind="main"
            icon={IconCheckmark1}
            onClick={() => void handleSaveInterests()}
          >
            {interestsFeed
              ? t('Update interests', { defaultValue: 'Update interests' })
              : t('Create interests', { defaultValue: 'Create interests' })}
          </SettingAction>
        )}
      </SettingsSection>

      <SettingsSection title={t('News', { defaultValue: 'News' })}>
        <p className="s-intro">
          {t('Choose relays for the optional News feed.', {
            defaultValue: 'Choose relays for the optional News feed.'
          })}
        </p>
        <AddLine
          value={newNewsRelay}
          onChange={(value) => {
            setNewNewsRelay(value)
            setNewsRelayError(null)
          }}
          placeholder="wss://news.utxo.one"
          label={t('Add relay', { defaultValue: 'Add relay' })}
          error={newsRelayError}
          onSubmit={handleAddNewsRelay}
        />
        <Entries
          icon={IconNewspaper}
          items={newsRelays.map((relay) => ({ key: relay, label: simplifyUrl(relay) }))}
          onRemove={handleRemoveNewsRelay}
          empty={t('No news relays yet. Add one to turn on the feed.', {
            defaultValue: 'No news relays yet. Add one to turn on the feed.'
          })}
        />
      </SettingsSection>

      <SettingsSection title={t('Bookmarked relays', { defaultValue: 'Bookmarked relays' })}>
        {pubkey ? (
          <>
            <AddLine
              value={newBookmarkedRelay}
              onChange={(value) => {
                setNewBookmarkedRelay(value)
                setBookmarkedRelayError(null)
              }}
              placeholder="wss://relay.example.com"
              label={t('Add relay', { defaultValue: 'Add relay' })}
              error={bookmarkedRelayError}
              onSubmit={handleAddBookmarkedRelay}
            />
            <Entries
              icon={IconBookmark}
              items={favoriteRelays.map((relay) => ({ key: relay, label: simplifyUrl(relay) }))}
              onRemove={(relay) => void deleteFavoriteRelays([relay])}
              empty={t('No bookmarked relays yet.', { defaultValue: 'No bookmarked relays yet.' })}
            />
            <FollowsRelayRecommendations
              existingRelayUrls={favoriteRelays}
              title={t('From people you follow', { defaultValue: 'From people you follow' })}
              onAddRelay={(url) => {
                void addFavoriteRelays([url])
              }}
            />
          </>
        ) : (
          <div className="q-end">
            {t('Sign in to save bookmarked relays to your account.', {
              defaultValue: 'Sign in to save bookmarked relays to your account.'
            })}{' '}
            <button type="button" className="q-word" onClick={() => checkLogin()}>
              {t('Login')}
            </button>
          </div>
        )}
      </SettingsSection>
    </SettingsLayout>
  )
})

FeedsSettingsPage.displayName = 'FeedsSettingsPage'

export default FeedsSettingsPage

function AddLine({
  value,
  onChange,
  onSubmit,
  placeholder,
  label,
  error
}: {
  value: string
  onChange: (value: string) => void
  onSubmit: (event: FormEvent) => void
  placeholder: string
  label: string
  error: string | null
}) {
  const { t } = useTranslation()

  return (
    <>
      <form className="flex gap-3" onSubmit={onSubmit}>
        <Input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          aria-label={label}
          aria-invalid={!!error}
        />
        <Button type="submit" variant="secondary">
          {t('Add')}
        </Button>
      </form>
      {error && (
        <p className="mt-2 text-destructive" role="alert">
          {error}
        </p>
      )}
    </>
  )
}

function Entries({
  items,
  icon,
  onRemove,
  empty
}: {
  items: { key: string; label: string }[]
  icon: TSettingIcon
  onRemove: (key: string) => void
  empty: string
}) {
  if (!items.length) return <SettingsEmpty icon={icon}>{empty}</SettingsEmpty>
  return (
    <div className="mt-3">
      {items.map(({ key, label }) => (
        <div key={key} className="q-line">
          <span className="s-relay">
            <RelayIcon url={key} className="size-8" />
            <span>{label}</span>
          </span>
          <RemoveButton name={label} onClick={() => onRemove(key)} />
        </div>
      ))}
    </div>
  )
}
