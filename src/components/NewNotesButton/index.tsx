import { useFetchProfile } from '@/hooks'
import { Event } from 'nostr-tools'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

/** Says in the margin what has come in, and who from. Without a margin, it says so under the header. */
export default function NewNotesButton({
  newEvents,
  onClick
}: {
  newEvents: Event[]
  onClick?: () => void
}) {
  const { t } = useTranslation()
  const pubkeys = useMemo(
    () => Array.from(new Set(newEvents.map((event) => event.pubkey))),
    [newEvents]
  )
  const first = useKnownName(pubkeys[0])
  const second = useKnownName(pubkeys[1])
  const anchorRef = useRef<HTMLDivElement>(null)
  const margin = useMargin(anchorRef)
  const atTop = useReachedTop(anchorRef)

  const names = [first, second].filter(Boolean)
  const others = pubkeys.length > names.length

  const line = (
    <div
      className="q-fresh"
      data-in-margin={!!margin}
      data-at-top={atTop}
      role="status"
      aria-live="polite"
    >
      <button type="button" onClick={onClick}>
        <span>
          {newEvents.length === 1
            ? t('1 new note', { defaultValue: '1 new note' })
            : t('{{count}} new notes', {
                count: newEvents.length,
                defaultValue: '{{count}} new notes'
              })}
        </span>
        {names.length > 0 && (
          <>
            {' '}
            {others
              ? t('from {{names}} and others', {
                  names: names.join(', '),
                  defaultValue: 'from {{names}} and others',
                  interpolation: { escapeValue: false }
                })
              : t('from {{names}}', {
                  names: names.join(', '),
                  defaultValue: 'from {{names}}',
                  interpolation: { escapeValue: false }
                })}
          </>
        )}
      </button>
    </div>
  )

  return (
    <>
      <div ref={anchorRef} hidden />
      {margin === undefined ? null : margin ? createPortal(line, margin) : line}
    </>
  )
}

const HAS_MARGIN = '(min-width: 1181px)'

/** The place kept for this line beside the page: null without one, undefined before looking. */
function useMargin(anchorRef: React.RefObject<HTMLElement>) {
  const [margin, setMargin] = useState<Element | null>()

  useLayoutEffect(() => {
    const query = window.matchMedia(HAS_MARGIN)
    const look = () => {
      const page = anchorRef.current?.closest('.q-page')
      setMargin((query.matches && page?.querySelector('[data-new-notes-place]')) || null)
    }
    look()
    query.addEventListener('change', look)
    return () => query.removeEventListener('change', look)
  }, [anchorRef])

  return margin
}

/**
 * Under the header the line only takes up room once the reader is at the top. Further down it
 * would push the note they are reading.
 */
function useReachedTop(anchorRef: React.RefObject<HTMLElement>) {
  const [reached, setReached] = useState(false)

  useLayoutEffect(() => {
    const scroller = anchorRef.current?.closest('.q-scroll')
    const target = scroller ?? window
    const look = () => {
      if ((scroller ? scroller.scrollTop : window.scrollY) < 8) setReached(true)
    }
    look()
    target.addEventListener('scroll', look, { passive: true })
    return () => target.removeEventListener('scroll', look)
  }, [anchorRef])

  return reached
}

/** A name to read, or nothing while it is still only a key. */
function useKnownName(pubkey?: string) {
  const { profile } = useFetchProfile(pubkey)
  const name = profile?.username?.trim()
  return name && !name.startsWith('npub1') ? name : undefined
}
