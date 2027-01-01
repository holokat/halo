import { IconLightningBolt } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconLightningBolt'
import { openCinema } from '@/components/Cinema/store'
import FollowButton from '@/components/FollowButton'
import InvitedBy from '@/components/InvitedBy'
import ProfileAbout from '@/components/ProfileAbout'
import ProfileBanner from '@/components/ProfileBanner'
import ProfileOptions from '@/components/ProfileOptions'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { useFetchFollowings, useFetchProfile } from '@/hooks'
import { useCopy } from '@/hooks/useCopy'
import { toMuteList, toProfileEditor } from '@/lib/link'
import { generateImageByPubkey } from '@/lib/pubkey'
import { SecondaryPageLink, useSecondaryPage } from '@/PageManager'
import { useMuteList } from '@/providers/MuteListProvider'
import { useNostr } from '@/providers/NostrProvider'
import client from '@/services/client.service'
import { useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import NotFound from '../NotFound'
import ProfileGallery from '../ProfileGallery'
import FollowedBy from './FollowedBy'
import Followings from './Followings'
import ProfileFeed from './ProfileFeed'

export default function Profile({ id }: { id?: string }) {
  const { t } = useTranslation()
  const { push } = useSecondaryPage()
  const { profile, isFetching } = useFetchProfile(id)
  const { pubkey: accountPubkey } = useNostr()
  const { mutePubkeySet } = useMuteList()
  const { followings } = useFetchFollowings(profile?.pubkey)
  const { copied, copy } = useCopy()
  const isSelf = accountPubkey === profile?.pubkey
  const isFollowingYou = !!accountPubkey && !isSelf && followings.includes(accountPubkey)
  const isMuted = !!profile?.pubkey && !isSelf && mutePubkeySet.has(profile.pubkey)
  const defaultImage = useMemo(
    () => (profile?.pubkey ? generateImageByPubkey(profile.pubkey) : ''),
    [profile?.pubkey]
  )

  useEffect(() => {
    if (!profile?.pubkey) return

    void Promise.all([
      client.forceUpdateRelayListEvent(profile.pubkey),
      client.fetchProfile(profile.pubkey, true)
    ])
  }, [profile?.pubkey])

  if (!profile && isFetching) {
    return (
      <div className="q-person" aria-busy="true">
        <Skeleton className="q-portrait rounded-full" />
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="mt-6 h-6 w-full" />
        <Skeleton className="mt-3 h-6 w-1/2" />
      </div>
    )
  }
  if (!profile) return <NotFound />

  const { banner, username, about, avatar, pubkey, website, lightning, gallery } = profile
  const pictures = [banner, avatar].filter(Boolean).map((url) => ({ url: url!, pubkey }))
  const open = (url: string, e: React.MouseEvent<HTMLElement>) =>
    openCinema(
      { photos: pictures },
      pictures.findIndex((picture) => picture.url === url),
      e.currentTarget
    )

  return (
    <>
      {banner && (
        <button
          type="button"
          className="q-banner"
          aria-label={t('Open banner', { defaultValue: 'Open banner' })}
          onClick={(e) => open(banner, e)}
        >
          <ProfileBanner banner={banner} pubkey={pubkey} className="h-full w-full" isLCP />
        </button>
      )}
      <div className="q-person">
        <button
          type="button"
          className="q-portrait"
          disabled={!avatar}
          aria-label={t('Open profile picture', { defaultValue: 'Open profile picture' })}
          onClick={(e) => avatar && open(avatar, e)}
        >
          <Avatar className="h-full w-full">
            <AvatarImage src={avatar} alt="" className="object-cover object-center" />
            <AvatarFallback>
              <img src={defaultImage} alt="" className="size-full object-cover" />
            </AvatarFallback>
          </Avatar>
        </button>
        <h1 className="select-text">{username}</h1>
        {about && (
          <ProfileAbout
            key={pubkey}
            about={about}
            className="qr mt-4 whitespace-pre-wrap break-words"
            clip
          />
        )}
        <div className="q-row mt-5">
          {isSelf ? (
            <button type="button" className="q-act" onClick={() => push(toProfileEditor())}>
              {t('Edit profile', { defaultValue: 'Edit profile' })}
            </button>
          ) : (
            <FollowButton pubkey={pubkey} />
          )}
          <Followings pubkey={pubkey} />
          {isSelf && (
            <SecondaryPageLink to={toMuteList()} className="q-w">
              {t('{{count}} muted', {
                count: mutePubkeySet.size,
                defaultValue: '{{count}} muted'
              })}
            </SecondaryPageLink>
          )}
          {website && (
            <a
              href={website}
              target="_blank"
              rel="noreferrer noopener"
              className="q-w max-w-full truncate"
            >
              {website.replace(/^https?:\/\/(www\.)?|\/$/g, '')}
            </a>
          )}
          {lightning && (
            <button
              type="button"
              className="q-w flex max-w-full items-center gap-1.5"
              aria-label={t('Copy Lightning address {{address}}', {
                address: lightning,
                defaultValue: 'Copy Lightning address {{address}}'
              })}
              onClick={() => void copy(lightning)}
            >
              <IconLightningBolt size={17} className="shrink-0" />
              <span className="truncate" aria-live="polite">
                {copied ? t('Copied!') : lightning}
              </span>
            </button>
          )}
          <ProfileOptions pubkey={pubkey} />
        </div>
        {(isFollowingYou || isMuted) && (
          <p className="qn-to mt-2">
            {[isFollowingYou && t('Follows you'), isMuted && t('Muted')].filter(Boolean).join(', ')}
          </p>
        )}
        {!isSelf && <FollowedBy pubkey={pubkey} />}
        <InvitedBy pubkey={pubkey} />
      </div>
      <ProfileGallery pubkey={pubkey} gallery={gallery} />
      <ProfileFeed pubkey={pubkey} />
    </>
  )
}
