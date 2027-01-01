import Uploader from '@/components/PostEditor/Uploader'
import ProfileBanner from '@/components/ProfileBanner'
import ProfileGalleryManager from '@/components/ProfileGalleryManager'
import Username from '@/components/Username'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import LightningAddressField from '@/components/LightningAddressField'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import SecondaryPageLayout from '@/layouts/SecondaryPageLayout'
import { useLoadOwnList } from '@/hooks/useLoadOwnList'
import { createProfileDraftEvent } from '@/lib/draft-event'
import { normalizeLightningAddress } from '@/lib/lightning-address'
import { generateImageByPubkey } from '@/lib/pubkey'
import { toProfile } from '@/lib/link'
import { SecondaryPageLink, useSecondaryPage } from '@/PageManager'
import { useNostr } from '@/providers/NostrProvider'
import { kinds } from 'nostr-tools'
import { forwardRef, useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

const ProfileEditorPage = forwardRef(({ index }: { index?: number }, ref) => {
  const { t } = useTranslation()
  const { pop } = useSecondaryPage()
  const { account, profile, profileEvent, publish, updateProfileEvent } = useNostr()
  const loadOwnList = useLoadOwnList()
  const [banner, setBanner] = useState<string>('')
  const [avatar, setAvatar] = useState<string>('')
  const [username, setUsername] = useState<string>('')
  const [about, setAbout] = useState<string>('')
  const [website, setWebsite] = useState<string>('')
  const [lightning, setLightning] = useState<string>('')
  const [hasChanged, setHasChanged] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadingBanner, setUploadingBanner] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const defaultImage = useMemo(
    () => (account ? generateImageByPubkey(account.pubkey) : undefined),
    [account]
  )

  useEffect(() => {
    if (profile) {
      setBanner(profile.banner ?? '')
      setAvatar(profile.avatar ?? '')
      setUsername(profile.original_username ?? '')
      setAbout(profile.about ?? '')
      setWebsite(profile.website ?? '')
      setLightning(profile.lightning ?? '')
    } else {
      setBanner('')
      setAvatar('')
      setUsername('')
      setAbout('')
      setWebsite('')
      setLightning('')
    }
  }, [profile])

  // The gallery publishes itself, so it never needs the Save button.
  const handleGalleryChange = useCallback(() => {}, [])

  if (!account || !profile) return null

  const lightningAddress = normalizeLightningAddress(lightning)
  const isLightningWrong = !!lightning.trim() && !lightningAddress

  const save = async () => {
    if (isLightningWrong) return
    setSaving(true)
    setHasChanged(false)

    try {
      const latest = await loadOwnList(kinds.Metadata, profileEvent)
      const oldProfileContent = latest ? JSON.parse(latest.content) : {}
      const newProfileContent = {
        ...oldProfileContent,
        display_name: username,
        displayName: username,
        name: oldProfileContent.name ?? username,
        about,
        website,
        banner,
        picture: avatar
      }

      if (lightningAddress) newProfileContent.lud16 = lightningAddress
      // An address Halo couldn't read was never shown here, so clearing nothing must not lose it.
      else if (profile.lightning) delete newProfileContent.lud16

      // Remove legacy gallery from kind 0 (we're using kind 30001 now)
      delete newProfileContent.gallery

      // Save profile metadata (kind 0)
      const profileDraftEvent = createProfileDraftEvent(
        JSON.stringify(newProfileContent),
        latest?.tags
      )
      const newProfileEvent = await publish(profileDraftEvent)
      await updateProfileEvent(newProfileEvent)

      // Note: Gallery list (kind 30001) is automatically published by ProfileGalleryManager

      pop()
    } catch (err) {
      console.error('Failed to save profile:', err)
      setHasChanged(true)
    } finally {
      setSaving(false)
    }
  }

  const onBannerUploadSuccess = ({ url }: { url: string }) => {
    setBanner(url)
    setHasChanged(true)
  }

  const onAvatarUploadSuccess = ({ url }: { url: string }) => {
    setAvatar(url)
    setHasChanged(true)
  }

  return (
    <SecondaryPageLayout
      ref={ref}
      index={index}
      title={t('Edit profile', { defaultValue: 'Edit profile' })}
    >
      <form
        className="q-col grid gap-8"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="grid grid-cols-[112px_1fr] gap-4">
          <Uploader
            onUploadSuccess={onAvatarUploadSuccess}
            onUploadStart={() => setUploadingAvatar(true)}
            onUploadEnd={() => setUploadingAvatar(false)}
            className="cursor-pointer"
          >
            <Avatar className="size-28">
              <AvatarImage src={avatar} alt="" className="object-cover object-center" />
              <AvatarFallback>
                <img src={defaultImage} alt="" className="size-full" />
              </AvatarFallback>
            </Avatar>
            <span className="q-word mt-2 inline-block">
              {uploadingAvatar
                ? t('Uploading', { defaultValue: 'Uploading' })
                : t('Change photo', { defaultValue: 'Change photo' })}
            </span>
          </Uploader>
          <Uploader
            onUploadSuccess={onBannerUploadSuccess}
            onUploadStart={() => setUploadingBanner(true)}
            onUploadEnd={() => setUploadingBanner(false)}
            className="min-w-0 cursor-pointer"
          >
            {banner ? (
              <ProfileBanner
                banner={banner}
                pubkey={account.pubkey}
                className="h-28 w-full rounded-lg object-cover"
              />
            ) : (
              <div className="h-28 w-full rounded-lg bg-muted" />
            )}
            <span className="q-word mt-2 inline-block">
              {uploadingBanner
                ? t('Uploading', { defaultValue: 'Uploading' })
                : banner
                  ? t('Change banner', { defaultValue: 'Change banner' })
                  : t('Add a banner', { defaultValue: 'Add a banner' })}
            </span>
          </Uploader>
        </div>
        <Item>
          <Label htmlFor="profile-username-input">{t('Display Name')}</Label>
          <Input
            id="profile-username-input"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value)
              setHasChanged(true)
            }}
          />
        </Item>
        <Item>
          <Label htmlFor="profile-about-textarea">{t('Bio')}</Label>
          <Textarea
            id="profile-about-textarea"
            className="h-32"
            value={about}
            onChange={(e) => {
              setAbout(e.target.value)
              setHasChanged(true)
            }}
          />
        </Item>
        <Item>
          <Label htmlFor="profile-website-input">{t('Website')}</Label>
          <Input
            id="profile-website-input"
            value={website}
            onChange={(e) => {
              setWebsite(e.target.value)
              setHasChanged(true)
            }}
          />
        </Item>
        <LightningAddressField
          id="profile-lightning-input"
          value={lightning}
          onChange={(value) => {
            setLightning(value)
            setHasChanged(true)
          }}
        />
        <div className="q-row mt-0">
          <button
            type="submit"
            className="q-act"
            disabled={saving || !hasChanged || isLightningWrong}
          >
            {saving ? t('Saving', { defaultValue: 'Saving' }) : t('Save')}
          </button>
          <button type="button" className="q-w" onClick={() => pop()}>
            {t('Cancel')}
          </button>
        </div>
        <ProfileGalleryManager onChange={handleGalleryChange} />
        {(profile.joined_through || profile.joined_at) && (
          <p className="text-muted-foreground">
            {t('Joined')}{' '}
            {profile.joined_at && new Date(profile.joined_at * 1000).toLocaleDateString()}{' '}
            {profile.joined_through && (
              <>
                {t('through', { defaultValue: 'through' })}{' '}
                <SecondaryPageLink to={toProfile(profile.joined_through)} className="q-word">
                  <Username userId={profile.joined_through} noLink />
                </SecondaryPageLink>
              </>
            )}
          </p>
        )}
      </form>
    </SecondaryPageLayout>
  )
})
ProfileEditorPage.displayName = 'ProfileEditorPage'
export default ProfileEditorPage

function Item({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-2">{children}</div>
}
