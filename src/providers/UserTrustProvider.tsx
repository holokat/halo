import client from '@/services/client.service'
import storage from '@/services/local-storage.service'
import strangers from '@/services/strangers.service'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useNostr } from '@/providers/NostrProvider'

type TUserTrustContext = {
  hideUntrustedInteractions: boolean
  hideUntrustedNotifications: boolean
  hideUntrustedNotes: boolean
  trustLevel: number
  updateHideUntrustedInteractions: (hide: boolean) => void
  updateHideUntrustedNotifications: (hide: boolean) => void
  updateHideUntrustedNotes: (hide: boolean) => void
  updateTrustLevel: (level: number) => void
  isUserTrusted: (pubkey: string) => boolean
  isUserTrustedForInteractions: (pubkey: string) => boolean
  isUserFollowed: (pubkey: string) => boolean
  /** Yourself, people you follow or whose notes you liked, and people several of them follow. */
  isVouchedFor: (pubkey: string) => boolean
  /** Whether everyone in your network has been looked up, so a stranger really is one. */
  isNetworkKnown: boolean
}

const UserTrustContext = createContext<TUserTrustContext | undefined>(undefined)

export const useUserTrust = () => {
  const context = useContext(UserTrustContext)
  if (!context) {
    throw new Error('useUserTrust must be used within a UserTrustProvider')
  }
  return context
}

const wotSet = new Set<string>()
const followsSet = new Set<string>()
/** How many of the people you follow follow somebody. */
const vouches = new Map<string, number>()
const likedSet = new Set<string>()
/** One follow is easily had, so how somebody behaves only stops mattering at three. */
const ENOUGH_VOUCHES = 3
strangers.getVouches = (pubkey) => vouches.get(pubkey) ?? 0

export function UserTrustProvider({ children }: { children: React.ReactNode }) {
  const { pubkey: currentPubkey } = useNostr()
  const [hideUntrustedInteractions, setHideUntrustedInteractions] = useState(() =>
    storage.getHideUntrustedInteractions()
  )
  const [hideUntrustedNotifications, setHideUntrustedNotifications] = useState(() =>
    storage.getHideUntrustedNotifications()
  )
  const [hideUntrustedNotes, setHideUntrustedNotes] = useState(() =>
    storage.getHideUntrustedNotes()
  )
  const [trustLevel, setTrustLevel] = useState(() => storage.getTrustLevel())
  const [trustGraphVersion, setTrustGraphVersion] = useState(0)
  const [networkKnownFor, setNetworkKnownFor] = useState<string | null>(null)

  useEffect(() => {
    if (!currentPubkey) return
    let isCurrent = true
    setNetworkKnownFor(null)

    const initWoT = async () => {
      // Clear previous data
      wotSet.clear()
      followsSet.clear()
      vouches.clear()
      likedSet.clear()
      setTrustGraphVersion((v) => v + 1)

      void client.fetchLikedPeople(currentPubkey).then((people) => {
        if (!isCurrent || !people.length) return
        people.forEach((pubkey) => likedSet.add(pubkey))
        setTrustGraphVersion((v) => v + 1)
      })
      const followings = await client.fetchFollowings(currentPubkey)
      // Another account took over meanwhile; its network must not get mixed with this one.
      if (!isCurrent) return
      followings.forEach((pubkey) => {
        followsSet.add(pubkey)
        wotSet.add(pubkey)
      })
      setTrustGraphVersion((v) => v + 1)

      const batchSize = 20
      for (let i = 0; i < followings.length; i += batchSize) {
        const batch = followings.slice(i, i + batchSize)
        const previousWoTSize = wotSet.size
        await Promise.allSettled(
          batch.map(async (pubkey) => {
            const _followings = await client.fetchFollowings(pubkey)
            if (!isCurrent) return
            new Set(_followings).forEach((following) => {
              wotSet.add(following)
              vouches.set(following, (vouches.get(following) ?? 0) + 1)
            })
          })
        )
        if (!isCurrent) return
        if (wotSet.size !== previousWoTSize) {
          setTrustGraphVersion((v) => v + 1)
        }
        await new Promise((resolve) => setTimeout(resolve, 200))
      }
    }
    initWoT()
      .catch((error) => console.warn('Could not look up your network:', error))
      .finally(() => {
        if (isCurrent) setNetworkKnownFor(currentPubkey)
      })
    return () => {
      isCurrent = false
    }
  }, [currentPubkey])

  const isUserFollowed = useCallback(
    (pubkey: string) => {
      if (!currentPubkey) return false
      return followsSet.has(pubkey)
    },
    [currentPubkey, trustGraphVersion]
  )

  const isVouchedFor = useCallback(
    (pubkey: string) => {
      if (!currentPubkey) return false
      if (pubkey === currentPubkey || followsSet.has(pubkey) || likedSet.has(pubkey)) return true
      return (vouches.get(pubkey) ?? 0) >= ENOUGH_VOUCHES
    },
    [currentPubkey, trustGraphVersion]
  )

  const isUserTrustedForInteractions = useCallback(
    (pubkey: string) => {
      if (!currentPubkey || pubkey === currentPubkey) return true
      return wotSet.has(pubkey)
    },
    [currentPubkey, trustGraphVersion]
  )

  const isUserTrusted = useCallback(
    (pubkey: string) => {
      if (!currentPubkey || pubkey === currentPubkey) return true

      // Trust levels:
      // 0: Everyone (show all)
      // 1: Network + Follows (WoT - people you follow + people they follow)
      // 2: Follows only (only people you directly follow)
      // 3: You only (only your own posts)

      switch (trustLevel) {
        case 0:
          return true
        case 1:
          return isUserTrustedForInteractions(pubkey)
        case 2:
          return followsSet.has(pubkey)
        case 3:
          return false // Only show own posts (already handled above)
        default:
          return isUserTrustedForInteractions(pubkey)
      }
    },
    [currentPubkey, trustLevel, trustGraphVersion, isUserTrustedForInteractions]
  )

  const updateHideUntrustedInteractions = (hide: boolean) => {
    setHideUntrustedInteractions(hide)
    storage.setHideUntrustedInteractions(hide)
  }

  const updateHideUntrustedNotifications = (hide: boolean) => {
    setHideUntrustedNotifications(hide)
    storage.setHideUntrustedNotifications(hide)
  }

  const updateHideUntrustedNotes = (hide: boolean) => {
    setHideUntrustedNotes(hide)
    storage.setHideUntrustedNotes(hide)
  }

  const updateTrustLevel = (level: number) => {
    setTrustLevel(level)
    storage.setTrustLevel(level)
  }

  return (
    <UserTrustContext.Provider
      value={{
        hideUntrustedInteractions,
        hideUntrustedNotifications,
        hideUntrustedNotes,
        trustLevel,
        updateHideUntrustedInteractions,
        updateHideUntrustedNotifications,
        updateHideUntrustedNotes,
        updateTrustLevel,
        isUserTrusted,
        isUserTrustedForInteractions,
        isUserFollowed,
        isVouchedFor,
        isNetworkKnown: !!currentPubkey && networkKnownFor === currentPubkey
      }}
    >
      {children}
    </UserTrustContext.Provider>
  )
}
