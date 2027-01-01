import { IconBubbleQuotes } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconBubbleQuotes'
import { Drawer, DrawerContent, DrawerOverlay } from '@/components/ui/drawer'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import useDeferredAction from '@/hooks/useDeferredAction'
import { EASE_OUT, isCalm, ripple } from '@/lib/joy'
import { useNoteStatsById } from '@/hooks/useNoteStatsById'
import { createRepostDraftEvent } from '@/lib/draft-event'
import { getNoteBech32Id } from '@/lib/event'
import { useNostr } from '@/providers/NostrProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import noteStatsService from '@/services/note-stats.service'
import { IconArrowsRepeat } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowsRepeat'
import { Event } from 'nostr-tools'
import { useMemo, useState, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import PostEditor from '../PostEditor'
import { formatCount } from './utils'

export default function RepostButton({ event }: { event: Event }) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const { hideUntrustedInteractions, isUserTrustedForInteractions } = useUserTrust()
  const { publish, checkLogin, pubkey } = useNostr()
  const noteStats = useNoteStatsById(event.id)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [reposting, setReposting] = useState(false)
  const [isPostDialogOpen, setIsPostDialogOpen] = useState(false)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const deferAction = useDeferredAction()
  const { repostCount, hasReposted } = useMemo(() => {
    return {
      repostCount: hideUntrustedInteractions
        ? noteStats?.reposts?.filter((repost) => isUserTrustedForInteractions(repost.pubkey)).length
        : noteStats?.reposts?.length,
      hasReposted: pubkey ? noteStats?.repostPubkeySet?.has(pubkey) : false
    }
  }, [noteStats, pubkey, hideUntrustedInteractions, isUserTrustedForInteractions])
  const canRepost = !hasReposted && !reposting

  const repost = async () => {
    checkLogin(async () => {
      if (!canRepost || !pubkey) return

      setReposting(true)
      const timer = setTimeout(() => setReposting(false), 5000)

      try {
        const hasReposted = noteStats?.repostPubkeySet?.has(pubkey)
        if (hasReposted) return
        if (!noteStats?.updatedAt) {
          const noteStats = await noteStatsService.fetchNoteStats(event, pubkey)
          if (noteStats.repostPubkeySet?.has(pubkey)) {
            return
          }
        }

        const repost = createRepostDraftEvent(event)
        const evt = await publish(repost)
        noteStatsService.updateNoteStatsByEvents([evt])
        const icon = buttonRef.current?.querySelector('svg')
        if (icon && !isCalm()) {
          icon.animate([{ transform: 'none' }, { transform: 'rotate(360deg)' }], {
            duration: 700,
            easing: EASE_OUT
          })
          ripple(icon)
        }
      } catch (error) {
        console.error('repost failed', error)
      } finally {
        setReposting(false)
        clearTimeout(timer)
      }
    })
  }

  const label = repostCount
    ? `${repostCount} ${repostCount === 1 ? t('repost') : t('reposts')}`
    : t('Repost')
  const trigger = (
    <button
      ref={buttonRef}
      type="button"
      data-act="repost"
      title={t('Repost')}
      aria-label={label}
      data-quiet={!repostCount && !hasReposted}
      onClick={() => {
        if (isSmallScreen) {
          setIsDrawerOpen(true)
        }
      }}
      aria-pressed={!!hasReposted}
      disabled={reposting}
    >
      <IconArrowsRepeat />
      {!!repostCount && formatCount(repostCount)}
    </button>
  )

  const quoteLink = useMemo(() => '\nnostr:' + getNoteBech32Id(event), [event])
  const postEditor = (
    <PostEditor
      open={isPostDialogOpen}
      setOpen={setIsPostDialogOpen}
      defaultContent={quoteLink}
      quotedEvent={event}
    />
  )

  const runMenuAction = (action: () => void) => {
    setMenuOpen(false)
    deferAction(action)
  }

  if (isSmallScreen) {
    return (
      <>
        {trigger}
        <Drawer open={isDrawerOpen} onOpenChange={setIsDrawerOpen}>
          <DrawerOverlay onClick={() => setIsDrawerOpen(false)} />
          <DrawerContent label={t('Repost')} hideOverlay>
            <div className="grid px-6 pb-4 pt-2 text-[17px]">
              <button
                type="button"
                className="flex min-h-12 items-center gap-4 text-start disabled:opacity-40 [&_svg]:size-[21px] [&_svg]:opacity-75"
                disabled={!canRepost}
                onClick={(e) => {
                  e.stopPropagation()
                  setIsDrawerOpen(false)
                  repost()
                }}
              >
                <IconArrowsRepeat />
                {hasReposted ? t('Reposted', { defaultValue: 'Reposted' }) : t('Repost')}
              </button>
              <button
                type="button"
                className="flex min-h-12 items-center gap-4 text-start [&_svg]:size-[21px] [&_svg]:opacity-75"
                onClick={(e) => {
                  e.stopPropagation()
                  setIsDrawerOpen(false)
                  checkLogin(() => {
                    setIsPostDialogOpen(true)
                  })
                }}
              >
                <IconBubbleQuotes />
                {t('Quote')}
              </button>
            </div>
          </DrawerContent>
        </Drawer>
        {postEditor}
      </>
    )
  }

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault()
              runMenuAction(repost)
            }}
            disabled={!canRepost}
          >
            <IconArrowsRepeat />
            {hasReposted ? t('Reposted', { defaultValue: 'Reposted' }) : t('Repost')}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={(event) => {
              event.preventDefault()
              runMenuAction(() => {
                checkLogin(() => {
                  setIsPostDialogOpen(true)
                })
              })
            }}
          >
            <IconBubbleQuotes />
            {t('Quote')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {postEditor}
    </>
  )
}
