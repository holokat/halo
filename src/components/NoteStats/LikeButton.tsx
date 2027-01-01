import { Drawer, DrawerContent, DrawerOverlay } from '@/components/ui/drawer'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { useNoteStatsById } from '@/hooks/useNoteStatsById'
import { pop, ripple, scatter } from '@/lib/joy'
import { getWeightedReactionCount, isStandardLikeEmoji } from '@/lib/reaction'
import { cn } from '@/lib/utils'
import { useNostr } from '@/providers/NostrProvider'
import { useDefaultReactionEmojis } from '@/providers/DefaultReactionEmojisProvider'
import { useScreenSize } from '@/providers/ScreenSizeProvider'
import { useUserTrust } from '@/providers/UserTrustProvider'
import { TEmoji, TNoteReaction } from '@/types'
import { IconHeart as IconHeartFilled } from '@central-icons-react/round-filled-radius-2-stroke-1.5/IconHeart'
import { IconHeart } from '@central-icons-react/round-outlined-radius-2-stroke-1.5/IconHeart'
import { Event } from 'nostr-tools'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Emoji from '../Emoji'
import SuggestedEmojis from '../SuggestedEmojis'
import {
  beginOptimisticReaction,
  beginOptimisticReactionRemoval,
  type TOptimisticReactionOptions
} from './reaction'
import { formatCount } from './utils'

const EmojiPicker = lazy(() => import('../EmojiPicker'))

const BOOST_ACTIVATION_MS = 420
const BOOST_CHECKPOINT_MS = [140, 280]
const BOOST_INCREMENT_MS = 120
const BOOST_TAP_SLOP_PX = 14
const BOOST_INDICATOR_FADE_MS = 320
const BOOST_INDICATOR_HIDE_MS = 950

function EmojiPickerFallback() {
  return (
    <div className="w-[350px] h-[400px] p-4 flex flex-col gap-2">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-8 w-full" />
      <div className="grid grid-cols-8 gap-2 flex-1">
        {Array.from({ length: 40 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-8 rounded" />
        ))}
      </div>
    </div>
  )
}

function triggerHaptic(pattern: number | number[]) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return
  navigator.vibrate(pattern)
}

const INITIAL_CHARGE_STATE = {
  pointerId: null as number | null,
  startX: 0,
  startY: 0,
  activated: false,
  bonusCount: 0
}

export default function LikeButton({ event }: { event: Event }) {
  const { t } = useTranslation()
  const { isSmallScreen } = useScreenSize()
  const { pubkey, signEvent, checkLogin, attemptDelete } = useNostr()
  const { reactionOptionsEnabled } = useDefaultReactionEmojis()
  const { hideUntrustedInteractions, isUserTrustedForInteractions } = useUserTrust()
  const [liking, setLiking] = useState(false)
  const [isEmojiReactionsOpen, setIsEmojiReactionsOpen] = useState(false)
  const [isPickerOpen, setIsPickerOpen] = useState(false)
  const [isBoostActive, setIsBoostActive] = useState(false)
  const [boostBonusCount, setBoostBonusCount] = useState(0)
  const [releasedBonusCount, setReleasedBonusCount] = useState(0)
  const [isReleasedBonusFading, setIsReleasedBonusFading] = useState(false)
  const publishInFlightRef = useRef(false)
  const suppressClickRef = useRef(false)
  const chargeStateRef = useRef({ ...INITIAL_CHARGE_STATE })
  const activationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const checkpointTimerRefs = useRef<ReturnType<typeof setTimeout>[]>([])
  const incrementTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const indicatorFadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const indicatorHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const noteStats = useNoteStatsById(event.id)
  const { myLastReaction, likeCount } = useMemo(() => {
    const stats = noteStats || {}
    const myLike = (stats.likes ?? []).reduce<TNoteReaction | undefined>((latest, like) => {
      if (like.pubkey !== pubkey) return latest
      if (!latest || like.created_at >= latest.created_at) return like
      return latest
    }, undefined)
    const likes = hideUntrustedInteractions
      ? stats.likes?.filter((like) => isUserTrustedForInteractions(like.pubkey))
      : stats.likes

    return {
      myLastReaction: myLike,
      likeCount: getWeightedReactionCount(likes)
    }
  }, [noteStats, pubkey, hideUntrustedInteractions, isUserTrustedForInteractions])

  useEffect(() => {
    return () => {
      clearChargeTimers()
      clearReleasedIndicatorTimers()
    }
  }, [])

  const clearChargeTimers = () => {
    if (activationTimerRef.current) {
      clearTimeout(activationTimerRef.current)
      activationTimerRef.current = null
    }

    checkpointTimerRefs.current.forEach((timer) => clearTimeout(timer))
    checkpointTimerRefs.current = []

    if (incrementTimerRef.current) {
      clearInterval(incrementTimerRef.current)
      incrementTimerRef.current = null
    }
  }

  const clearReleasedIndicatorTimers = () => {
    if (indicatorFadeTimerRef.current) {
      clearTimeout(indicatorFadeTimerRef.current)
      indicatorFadeTimerRef.current = null
    }

    if (indicatorHideTimerRef.current) {
      clearTimeout(indicatorHideTimerRef.current)
      indicatorHideTimerRef.current = null
    }
  }

  const resetChargeState = () => {
    clearChargeTimers()
    chargeStateRef.current = { ...INITIAL_CHARGE_STATE }
    setIsBoostActive(false)
    setBoostBonusCount(0)
  }

  const showReleasedIndicator = (bonusCount: number) => {
    clearReleasedIndicatorTimers()

    if (bonusCount <= 0) {
      setReleasedBonusCount(0)
      setIsReleasedBonusFading(false)
      return
    }

    setReleasedBonusCount(bonusCount)
    setIsReleasedBonusFading(false)
    indicatorFadeTimerRef.current = setTimeout(() => {
      setIsReleasedBonusFading(true)
    }, BOOST_INDICATOR_FADE_MS)
    indicatorHideTimerRef.current = setTimeout(() => {
      setReleasedBonusCount(0)
      setIsReleasedBonusFading(false)
    }, BOOST_INDICATOR_HIDE_MS)
  }

  const like = async (
    emoji: string | TEmoji,
    { bonusCount = 0 }: TOptimisticReactionOptions = {}
  ) => {
    checkLogin(async () => {
      if (liking || publishInFlightRef.current || !pubkey) return

      setLiking(true)
      publishInFlightRef.current = true

      try {
        const { publishTask } = beginOptimisticReaction(event, emoji, pubkey, signEvent, {
          bonusCount
        })
        setLiking(false)
        // After the heart has filled in.
        requestAnimationFrame(() => celebrate(bonusCount))

        void publishTask
          .catch((error) => {
            console.error('like failed', error)
          })
          .finally(() => {
            publishInFlightRef.current = false
          })
      } catch (error) {
        console.error('like failed', error)
        setLiking(false)
        publishInFlightRef.current = false
      }
    })
  }

  const celebrate = (bonusCount: number) => {
    const heart = buttonRef.current?.querySelector('svg, img, span')
    if (!heart) return
    pop(heart, 1.45)
    ripple(heart, { size: 54 + Math.min(60, bonusCount * 4) })
    scatter(heart, 5 + bonusCount)
  }

  const unlike = async (reaction: TNoteReaction) => {
    checkLogin(async () => {
      if (liking || publishInFlightRef.current || !pubkey) return

      setLiking(true)
      publishInFlightRef.current = true

      try {
        const { deleteTask } = beginOptimisticReactionRemoval(event, reaction, attemptDelete)
        setLiking(false)

        void deleteTask
          .catch((error) => {
            console.error('unlike failed', error)
          })
          .finally(() => {
            publishInFlightRef.current = false
          })
      } catch (error) {
        console.error('unlike failed', error)
        setLiking(false)
        publishInFlightRef.current = false
      }
    })
  }

  const incrementBoostBonus = () => {
    const nextBonusCount = chargeStateRef.current.bonusCount + 1

    chargeStateRef.current.bonusCount = nextBonusCount
    setBoostBonusCount(nextBonusCount)

    if (nextBonusCount % 2 === 1 && buttonRef.current) {
      const heart = buttonRef.current.querySelector('svg')
      if (heart) ripple(heart, { size: 38 + Math.min(70, nextBonusCount * 4) })
    }

    if (nextBonusCount > 1 && nextBonusCount % 3 === 0) {
      triggerHaptic(4)
    }
  }

  const activateBoost = () => {
    if (chargeStateRef.current.pointerId === null || chargeStateRef.current.activated) return

    chargeStateRef.current.activated = true
    suppressClickRef.current = true
    setIsBoostActive(true)
    incrementBoostBonus()
    triggerHaptic([8, 18, 12])
    incrementTimerRef.current = setInterval(() => {
      incrementBoostBonus()
    }, BOOST_INCREMENT_MS)
  }

  const cancelBoost = (suppressClick = false) => {
    if (suppressClick) {
      suppressClickRef.current = true
    }
    resetChargeState()
  }

  const handleBoostPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || myLastReaction || liking || publishInFlightRef.current) return

    clearReleasedIndicatorTimers()
    setReleasedBonusCount(0)
    setIsReleasedBonusFading(false)
    suppressClickRef.current = false
    chargeStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      activated: false,
      bonusCount: 0
    }

    checkpointTimerRefs.current = BOOST_CHECKPOINT_MS.map((delay) =>
      setTimeout(() => {
        if (chargeStateRef.current.pointerId !== null && !chargeStateRef.current.activated) {
          triggerHaptic(4)
        }
      }, delay)
    )
    activationTimerRef.current = setTimeout(() => {
      activateBoost()
    }, BOOST_ACTIVATION_MS)
  }

  const handleBoostPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (chargeStateRef.current.pointerId !== e.pointerId) return

    const deltaX = e.clientX - chargeStateRef.current.startX
    const deltaY = e.clientY - chargeStateRef.current.startY
    const distance = Math.hypot(deltaX, deltaY)

    if (distance > BOOST_TAP_SLOP_PX) {
      cancelBoost(true)
    }
  }

  const handleBoostPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (chargeStateRef.current.pointerId !== e.pointerId) return

    const wasActivated = chargeStateRef.current.activated
    const finalBonusCount = chargeStateRef.current.bonusCount
    resetChargeState()

    if (wasActivated) {
      showReleasedIndicator(finalBonusCount)
      void like('+', { bonusCount: finalBonusCount })
    }
  }

  const handleBoostPointerCancel = () => {
    if (chargeStateRef.current.pointerId === null) return
    cancelBoost(true)
  }

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false
      e.preventDefault()
      e.stopPropagation()
      return
    }

    if (myLastReaction) {
      void unlike(myLastReaction)
      return
    }

    if (!reactionOptionsEnabled) {
      void like('❤️')
      return
    }

    setIsEmojiReactionsOpen(true)
  }

  const displayBonusCount = isBoostActive ? boostBonusCount : releasedBonusCount
  const showStandardLike = isBoostActive || isStandardLikeEmoji(myLastReaction?.emoji)
  const isLiked = !!myLastReaction || isBoostActive
  const label = likeCount
    ? `${likeCount} ${
        likeCount === 1
          ? t('like', { defaultValue: 'like' })
          : t('likes', { defaultValue: 'likes' })
      }`
    : t('Like')
  const trigger = (
    <button
      ref={buttonRef}
      type="button"
      className="relative"
      data-act="like"
      data-charging={isBoostActive}
      title={t('Like')}
      aria-label={label}
      disabled={liking}
      onPointerDownCapture={(e) => {
        if (reactionOptionsEnabled && !isSmallScreen) {
          e.preventDefault()
        }
      }}
      onPointerDown={handleBoostPointerDown}
      onPointerMove={handleBoostPointerMove}
      onPointerUp={handleBoostPointerUp}
      onPointerCancel={handleBoostPointerCancel}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') {
          handleBoostPointerCancel()
        }
      }}
      onClick={handleClick}
      onContextMenu={(e) => {
        if (isBoostActive) {
          e.preventDefault()
        }
      }}
      aria-pressed={isLiked}
    >
      {myLastReaction && !showStandardLike ? (
        <Emoji emoji={myLastReaction.emoji} classNames={{ img: 'size-5', text: 'text-lg/5' }} />
      ) : isLiked ? (
        <IconHeartFilled />
      ) : (
        <IconHeart />
      )}
      {!!likeCount && formatCount(likeCount)}
      {displayBonusCount > 0 && (
        <span
          className={cn(
            'absolute start-full ms-1.5 text-primary transition-opacity duration-300',
            !isBoostActive && isReleasedBonusFading && 'opacity-0'
          )}
        >
          +{displayBonusCount}
        </span>
      )}
    </button>
  )

  if (!reactionOptionsEnabled) {
    return trigger
  }

  if (isSmallScreen) {
    return (
      <>
        {trigger}
        <Drawer open={isEmojiReactionsOpen} onOpenChange={setIsEmojiReactionsOpen}>
          <DrawerOverlay onClick={() => setIsEmojiReactionsOpen(false)} />
          <DrawerContent label={t('Like')} hideOverlay>
            <Suspense fallback={<EmojiPickerFallback />}>
              <EmojiPicker
                showFavorites
                onEmojiClick={(emoji) => {
                  setIsEmojiReactionsOpen(false)
                  if (!emoji) return

                  like(emoji)
                }}
              />
            </Suspense>
          </DrawerContent>
        </Drawer>
      </>
    )
  }

  return (
    <DropdownMenu
      open={isEmojiReactionsOpen}
      onOpenChange={(open) => {
        setIsEmojiReactionsOpen(open)
        if (open) {
          setIsPickerOpen(false)
        }
      }}
    >
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent side="top" className="p-0 w-fit">
        {isPickerOpen ? (
          <Suspense fallback={<EmojiPickerFallback />}>
            <EmojiPicker
              onEmojiClick={(emoji, e) => {
                e.stopPropagation()
                setIsEmojiReactionsOpen(false)
                if (!emoji) return

                like(emoji)
              }}
            />
          </Suspense>
        ) : (
          <SuggestedEmojis
            onEmojiClick={(emoji) => {
              setIsEmojiReactionsOpen(false)
              like(emoji)
            }}
            onMoreButtonClick={() => {
              setIsPickerOpen(true)
            }}
          />
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
