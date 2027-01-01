import { useOptionalNostr } from '@/providers/NostrProvider'
import { useLowBandwidthMode } from '@/providers/LowBandwidthModeProvider'
import translateService from '@/services/translate'
import { detectLanguage } from '@/services/translate/detect'
import { collectPieces, putTogether } from '@/services/translate/text'
import { Event } from 'nostr-tools'
import { RefObject, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

/** A note scrolled past in a second isn't worth tens of megabytes. */
const DWELL_MS = 900

type TConnection = { saveData?: boolean; type?: string; effectiveType?: string }

/** On a phone plan, downloading a language is the reader's choice. */
function isMetered() {
  const connection = (navigator as Navigator & { connection?: TConnection }).connection
  if (!connection) return matchMedia('(pointer: coarse)').matches
  return (
    !!connection.saveData ||
    connection.type === 'cellular' ||
    /2g|3g/.test(connection.effectiveType ?? '')
  )
}

/** The words of a note in the reader's language, when it was written in another. */
export function useNoteTranslation(
  event: Event | undefined,
  texts: string[],
  limit: number,
  ref: RefObject<HTMLElement>
) {
  const { i18n } = useTranslation()
  const ownPubkey = useOptionalNostr()?.pubkey
  const { lowBandwidthMode } = useLowBandwidthMode()
  const { on, leave } = useSyncExternalStore(
    translateService.subscribe,
    translateService.getPreferences
  )
  const [near, setNear] = useState(false)
  const [onScreen, setOnScreen] = useState(false)
  const [asked, setAsked] = useState(false)
  const [original, setOriginal] = useState(false)
  const [, setDone] = useState(0)

  // What is being written in the note window isn't signed yet, and nobody needs their own notes.
  const canTranslate = on && !!event?.sig && event.pubkey !== ownPubkey
  const from = useMemo(
    () => (canTranslate ? detectLanguage(texts.join('\n')) : undefined),
    [canTranslate, texts]
  )
  const isForeign =
    !!from && !leave.includes(from) && from.split('-')[0] !== i18n.language.split('-')[0]

  // Notes that need no translation don't follow along while a language arrives.
  const version = useSyncExternalStore(
    translateService.subscribe,
    isForeign ? translateService.getVersion : () => 0
  )

  useEffect(() => {
    if (isForeign) void translateService.prepare().catch(() => undefined)
  }, [isForeign])

  const route = useMemo(
    () => (isForeign ? translateService.getRoute(from, i18n.language) : undefined),
    // The list of languages arrives a moment later, and says so.
    [isForeign, from, i18n.language, version]
  )
  const routeKey = route?.key
  const pieces = useMemo(
    () => (routeKey ? collectPieces(texts, limit) : []),
    [routeKey, texts, limit]
  )
  const state = route && translateService.getState(route)
  const translated = route && pieces.length ? translateService.peek(route, pieces) : undefined

  useEffect(() => {
    const element = ref.current
    if (!routeKey || !element) return
    const nearby = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), {
      rootMargin: '700px'
    })
    let timer: ReturnType<typeof setTimeout>
    const visible = new IntersectionObserver(([entry]) => {
      clearTimeout(timer)
      if (entry.isIntersecting) timer = setTimeout(() => setOnScreen(true), DWELL_MS)
      else setOnScreen(false)
    })
    nearby.observe(element)
    visible.observe(element)
    return () => {
      clearTimeout(timer)
      nearby.disconnect()
      visible.disconnect()
    }
  }, [routeKey, ref])

  const mayDownload = asked || (!lowBandwidthMode && !isMetered())
  const isWanted =
    !!route &&
    !translated &&
    pieces.length > 0 &&
    (state === 'ready' ? near : state !== 'failed' && onScreen && mayDownload)

  useEffect(() => {
    if (!isWanted || !route) return
    let isCurrent = true
    const { result, cancel } = translateService.translate(route, pieces)
    result.then(
      () => isCurrent && setDone((count) => count + 1),
      () => undefined
    )
    return () => {
      isCurrent = false
      cancel()
    }
    // A route is made anew with every change; its key says whether it is another one.
  }, [isWanted, routeKey, pieces])

  return useMemo(() => {
    if (!route || !from || !pieces.length) return undefined
    const name = (() => {
      try {
        return new Intl.DisplayNames([i18n.language], { type: 'language' }).of(from) ?? from
      } catch {
        return from
      }
    })()
    return {
      language: name,
      texts:
        translated && !original ? texts.map((text) => putTogether(text, translated)) : undefined,
      status: translated ? ('done' as const) : state,
      isShowingOriginal: original,
      progress: translateService.getProgress(route),
      size: translateService.getMissingSize(route),
      mustAsk: !mayDownload,
      toggle: () => setOriginal((value) => !value),
      start: () => setAsked(true),
      retry: () => {
        setAsked(true)
        translateService.retry(route)
      },
      leaveLanguage: () => translateService.setPreferences({ leave: [...leave, from] })
    }
    // `version` covers what the service knows: progress, sizes and choices.
  }, [route, from, pieces, translated?.size, original, state, mayDownload, version, texts])
}

export type TNoteTranslation = NonNullable<ReturnType<typeof useNoteTranslation>>
