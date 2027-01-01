import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

type TPicked = { note: HTMLElement; text: string; x: number; y: number }

/** Select words in a note and answer exactly those words. */
export default function Quoter() {
  const { t } = useTranslation()
  const [picked, setPicked] = useState<TPicked | null>(null)

  useEffect(() => {
    const read = () => {
      const selection = window.getSelection()
      const text = selection?.toString().replace(/\s+/g, ' ').trim() ?? ''
      const words = selection?.anchorNode?.parentElement?.closest<HTMLElement>('.qn-main .qr')
      const note = words?.closest<HTMLElement>('.qn')
      // Words of a quoted or answered note belong to somebody else's note.
      const isFromOther = !!words?.closest('.qq, .qn-parent')
      // These words are Halo's translation, not what the person wrote.
      const isTranslated = !!words?.closest('[data-translated]')
      if (
        !selection ||
        text.length < 3 ||
        !note ||
        isFromOther ||
        isTranslated ||
        !words?.contains(selection.focusNode)
      ) {
        setPicked(null)
        return
      }
      const rect = selection.getRangeAt(0).getBoundingClientRect()
      setPicked({
        note,
        text: text.length > 280 ? `${text.slice(0, 280).trimEnd()}…` : text,
        x: Math.min(window.innerWidth - 80, Math.max(80, rect.left + rect.width / 2)),
        y: Math.max(60, rect.top - 10)
      })
    }
    const settle = () => setTimeout(read, 0)
    const clear = () => {
      if (window.getSelection()?.isCollapsed) setPicked(null)
    }
    const drop = () => setPicked(null)
    document.addEventListener('pointerup', settle)
    document.addEventListener('keyup', settle)
    document.addEventListener('selectionchange', clear)
    document.addEventListener('scroll', drop, { capture: true, passive: true })
    return () => {
      document.removeEventListener('pointerup', settle)
      document.removeEventListener('keyup', settle)
      document.removeEventListener('selectionchange', clear)
      document.removeEventListener('scroll', drop, { capture: true })
    }
  }, [])

  if (!picked) return null

  return (
    <button
      type="button"
      className="q-quoter"
      style={{ left: picked.x, top: picked.y }}
      onPointerDown={(e) => e.preventDefault()}
      onClick={() => {
        picked.note.dispatchEvent(new CustomEvent('halo:quote', { detail: picked.text }))
        window.getSelection()?.removeAllRanges()
        setPicked(null)
      }}
    >
      {t('Reply to this', { defaultValue: 'Reply to this' })}
    </button>
  )
}
