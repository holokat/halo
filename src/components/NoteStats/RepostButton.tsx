import { Drawer, DrawerContent, DrawerOverlay } from '@/components/ui/drawer'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import useDeferredAction from '@/hooks/useDeferredAction'
import { useNoteStatsById } from '@/hooks/useNoteStatsById'
import { createRepostDraftEvent } from '@/lib/draft-event'
import { getNoteBech32Id } from '@/lib/event'
import { useNostr } from '@/providers/NostrProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import noteStatsService from '@/services/note-stats.service'
import { IconArrowsRepeat } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconArrowsRepeat'
import { Event } from 'nostr-tools'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import PostEditor from '../PostEditor'
import { formatCount } from './utils'

export default function RepostButton({ event }: { event: Event }) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const { hideUntrustedInteractions, isUserTrustedForInteractions } = useUserTrust()
  const { publish, checkLogin, pubkey } = useNostr()
  const noteStats = useNoteStatsById(event.id)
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
                className="min-h-12 text-start disabled:opacity-40"
                disabled={!canRepost}
                onClick={(e) => {
                  e.stopPropagation()
                  setIsDrawerOpen(false)
                  repost()
                }}
              >
                {hasReposted ? t('Reposted', { defaultValue: 'Reposted' }) : t('Repost')}
              </button>
              <button
                type="button"
                className="min-h-12 text-start"
                onClick={(e) => {
                  e.stopPropagation()
                  setIsDrawerOpen(false)
                  checkLogin(() => {
                    setIsPostDialogOpen(true)
                  })
                }}
              >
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
            {t('Quote')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {postEditor}
    </>
  )
}
