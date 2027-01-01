import NoteList from '@/components/NoteList'
import { BIG_RELAY_URLS } from '@/constants'
import client from '@/services/client.service'
import { TFeedSubRequest } from '@/types'
import { useEffect, useMemo, useState } from 'react'

const SHOW_KINDS = [1, 6]
const NO_PINS: string[] = []

/** Notes by the people on a list, asked from the relays each of them writes to. */
export default function ListNotes({
  pubkeys,
  filterMutedNotes
}: {
  pubkeys: string[]
  filterMutedNotes?: boolean
}) {
  const [subRequests, setSubRequests] = useState<TFeedSubRequest[]>([])
  const key = pubkeys.join(',')
  const people = useMemo(() => key.split(',').filter(Boolean), [key])

  useEffect(() => {
    let cancelled = false

    async function init() {
      // Ask now with the relays we already know. The rest is looked up meanwhile.
      const known = await client.generateSubRequestsForPubkeys(people, null, { cachedOnly: true })
      if (cancelled) return
      const unknownBefore = await client.countUnknownRelayLists(people)
      if (cancelled) return
      if (!unknownBefore) {
        setSubRequests(known)
        return
      }
      // Until we know where everyone writes, one busy relay must not leave the page empty.
      const mainRelays = { urls: BIG_RELAY_URLS.slice(0, 5), filter: { authors: people } }
      setSubRequests([...known, mainRelays])

      const complete = await client.generateSubRequestsForPubkeys(people)
      const unknownNow = await client.countUnknownRelayLists(people)
      if (cancelled || unknownNow === unknownBefore) return
      setSubRequests(unknownNow ? [...complete, mainRelays] : complete)
    }

    void init()
    return () => {
      cancelled = true
    }
  }, [people])

  return (
    <NoteList
      subRequests={subRequests}
      showKinds={SHOW_KINDS}
      filterMutedNotes={filterMutedNotes}
      pinnedEventIds={NO_PINS}
    />
  )
}
