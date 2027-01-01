import { askName, complain } from '@/lib/ask'
import { createProfileDraftEvent } from '@/lib/draft-event'
import { useNostr } from '@/providers/NostrProvider'
import client from '@/services/client.service'
import { kinds } from 'nostr-tools'
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

const DECLINED_KEY = 'halo:no-name:'

/**
 * Somebody who signs in with a fresh key has no profile, so Halo can only show their Account ID.
 * It offers the name they gave in hal, or asks for one. Nothing is published before they say yes.
 */
export default function NameOffer() {
  const { t } = useTranslation()
  const { account, profile, profileEvent, publish, updateProfileEvent } = useNostr()
  const pubkey = account?.pubkey
  const latest = useRef({ pubkey, publish, updateProfileEvent, t })
  latest.current = { pubkey, publish, updateProfileEvent, t }
  const offered = useRef(new Set<string>())

  // People who sign up in Halo choose their name there.
  const signsElsewhere = account?.signerType === 'nip-07' || account?.signerType === 'bunker'
  // A profile without an event is the stand-in Halo shows after looking and finding none.
  const hasNoProfile = !!profile && profile.pubkey === pubkey && !profileEvent

  useEffect(() => {
    if (!pubkey || !signsElsewhere || !hasNoProfile || offered.current.has(pubkey)) return
    if (localStorage.getItem(DECLINED_KEY + pubkey)) return
    offered.current.add(pubkey)
    const isStillHere = () => latest.current.pubkey === pubkey

    const offer = async () => {
      // A new profile replaces the old one, so make sure that there is none.
      const found = await client.findOwnList(pubkey, kinds.Metadata)
      if (!isStillHere()) return
      if (found.event) return latest.current.updateProfileEvent(found.event)
      if (!found.confirmed) return

      const known = await window.nostr?.peekIdentity?.().catch(() => null)
      if (!isStillHere()) return
      const name = await askName({ name: known?.pubkey === pubkey ? known.name : '' })
      if (!name) return localStorage.setItem(DECLINED_KEY + pubkey, '1')
      if (!isStillHere()) return

      const content = JSON.stringify({ display_name: name, displayName: name, name })
      try {
        const event = await latest.current.publish(createProfileDraftEvent(content))
        await latest.current.updateProfileEvent(event)
      } catch (error) {
        const { t } = latest.current
        complain(t('Your name was not saved', { defaultValue: 'Your name was not saved' }), error)
      }
    }
    void offer().catch((error) => console.warn('Failed to offer a name:', error))
  }, [pubkey, signsElsewhere, hasNoProfile])

  return null
}
