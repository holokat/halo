import { IconChainLink1 } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconChainLink1'
import { IconBellOff } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBellOff'
import { IconPeopleAdded } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconPeopleAdded'
import { IconLightningBolt } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconLightningBolt'
import { openCinema } from '@/components/Cinema/store'
import FollowButton from '@/components/FollowButton'
import InvitedBy from '@/components/InvitedBy'
import PersonHalo from '@/components/PersonHalo'
import ProfileAbout from '@/components/ProfileAbout'
import ProfileOptions from '@/components/ProfileOptions'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import { useFetchFollowings, useFetchProfile } from '@/hooks'
import { useCopy } from '@/hooks/useCopy'
import { toMuteList, toProfileEditor } from '@/lib/link'
import { generateImageByPubkey } from '@/lib/pubkey'
import { SecondaryPageLink, useSecondaryPage } from '@/PageManager'
import { useFollowList } from '@/providers/FollowListProvider'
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
  const { followings: myFollowings } = useFollowList()
  const { followings } = useFetchFollowings(profile?.pubkey)
  const { copied, copy } = useCopy()
  const isSelf = accountPubkey === profile?.pubkey
  const isFollowing = !!profile?.pubkey && myFollowings.includes(profile.pubkey)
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
        <PersonHalo>
          <Skeleton className="rounded-full" />
        </PersonHalo>
        <Skeleton className="h-11 w-2/3" />
        <Skeleton className="mt-6 h-6 w-full" />
        <Skeleton className="mt-3 h-6 w-1/2" />
      </div>
    )
  }
  if (!profile) return <NotFound />

  const { username, about, avatar, pubkey, website, lightning, gallery } = profile

  return (
    <>
      <div className="q-person">
        <PersonHalo pubkey={pubkey} worn={isSelf || isFollowing}>
          <button
            type="button"
            data-land-face={pubkey}
            disabled={!avatar}
            aria-label={t('Open profile picture', { defaultValue: 'Open profile picture' })}
            onClick={(e) =>
              avatar && openCinema({ photos: [{ url: avatar, pubkey }] }, 0, e.currentTarget)
            }
          >
            <Avatar className="h-full w-full">
              <AvatarImage src={avatar} alt="" className="object-cover object-center" />
              <AvatarFallback>
                <img src={defaultImage} alt="" className="size-full object-cover" />
              </AvatarFallback>
            </Avatar>
          </button>
        </PersonHalo>
        <div className="q-person-top">
          <h1 className="select-text">{username}</h1>
          {isSelf ? (
            <button type="button" className="q-act" onClick={() => push(toProfileEditor())}>
              {t('Edit profile', { defaultValue: 'Edit profile' })}
            </button>
          ) : (
            <FollowButton pubkey={pubkey} />
          )}
          <ProfileOptions pubkey={pubkey} />
        </div>
        {about && (
          <ProfileAbout
            key={pubkey}
            about={about}
            className="qr mt-3 whitespace-pre-wrap break-words"
            clip
          />
        )}
        <div className="q-about">
          {isFollowingYou && (
            <span>
              <IconPeopleAdded />
              {t('Follows you')}
            </span>
          )}
          {isMuted && (
            <span>
              <IconBellOff />
              {t('Muted')}
            </span>
          )}
          <Followings pubkey={pubkey} />
          {isSelf && mutePubkeySet.size > 0 && (
            <SecondaryPageLink to={toMuteList()}>
              <IconBellOff />
              {t('{{count}} muted', {
                count: mutePubkeySet.size,
                defaultValue: '{{count}} muted'
              })}
            </SecondaryPageLink>
          )}
          {website && (
            <a href={website} target="_blank" rel="noreferrer noopener">
              <IconChainLink1 />
              <span className="truncate">{website.replace(/^https?:\/\/(www\.)?|\/$/g, '')}</span>
            </a>
          )}
          {lightning && (
            <button
              type="button"
              aria-label={t('Copy Lightning address {{address}}', {
                address: lightning,
                defaultValue: 'Copy Lightning address {{address}}'
              })}
              onClick={() => void copy(lightning)}
            >
              <IconLightningBolt />
              <span className="truncate" aria-live="polite">
                {copied ? t('Copied!') : lightning}
              </span>
            </button>
          )}
        </div>
        {!isSelf && <FollowedBy pubkey={pubkey} />}
        <InvitedBy pubkey={pubkey} />
      </div>
      <ProfileGallery pubkey={pubkey} gallery={gallery} />
      <ProfileFeed pubkey={pubkey} />
    </>
  )
}
