import client from '@/services/client.service'
import { TProfile } from '@/types'
import { useEffect, useMemo, useState } from 'react'

/** Finds people in a list by what is in their profile, including those further down. */
export function useProfileSearch(pubkeys: string[], search: string) {
  const query = search.trim().toLowerCase()
  const isSearching = !!query
  const [profiles, setProfiles] = useState<Map<string, TProfile>>(new Map())

  useEffect(() => {
    if (!isSearching) return
    let isCancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const found = new Map<string, TProfile>()
    const show = () => {
      timer = undefined
      if (!isCancelled) setProfiles(new Map(found))
    }
    for (const pubkey of pubkeys) {
      const known = client.getCachedProfile(pubkey)
      if (known) {
        found.set(pubkey, known)
        continue
      }
      void client
        .fetchProfile(pubkey)
        .then((profile) => {
          if (!profile || isCancelled) return
          found.set(pubkey, profile)
          timer ??= setTimeout(show, 150)
        })
        .catch(() => undefined)
    }
    show()
    return () => {
      isCancelled = true
      clearTimeout(timer)
    }
  }, [pubkeys, isSearching])

  return useMemo(() => {
    if (!query) return pubkeys
    return pubkeys.filter((pubkey) => {
      const profile = profiles.get(pubkey)
      return [profile?.username, profile?.original_username, profile?.about, pubkey]
        .filter(Boolean)
        .some((words) => words!.toLowerCase().includes(query))
    })
  }, [pubkeys, query, profiles])
}
