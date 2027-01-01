import { usePrimaryPage } from '@/PageManager'
import { litNote, pickLight, stepLight } from '@/lib/reading-light'
import { useEffect } from 'react'

const isTyping = (target: EventTarget | null) =>
  target instanceof Element &&
  !!target.closest(
    'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"], [role="listbox"]'
  )

export default function ReadingLight({ onWrite }: { onWrite: () => void }) {
  const { navigate } = usePrimaryPage()

  useEffect(() => {
    let frame = 0
    const schedule = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        pickLight()
      })
    }
    document.addEventListener('scroll', schedule, { capture: true, passive: true })
    window.addEventListener('resize', schedule)
    const root = document.getElementById('root')
    const observer = new MutationObserver(schedule)
    if (root) {
      observer.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['hidden']
      })
    }
    schedule()
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('scroll', schedule, { capture: true })
      window.removeEventListener('resize', schedule)
      observer.disconnect()
    }
  }, [])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (isTyping(event.target) || document.querySelector('[role="dialog"]')) return
      // In Notifications it is the row under the pointer, or the one the keyboard is on.
      const row =
        document.querySelector('.q-news:focus-within') ?? document.querySelector('.q-news:hover')
      const act = (name: string) =>
        (row ?? litNote())?.querySelector<HTMLButtonElement>(`[data-act="${name}"]`)?.click()

      switch (event.key) {
        case 'j':
          stepLight(1)
          break
        case 'k':
          stepLight(-1)
          break
        case 'l':
          act('like')
          break
        case 'r':
          act('reply')
          break
        case '/':
          navigate('explore')
          break
        case 'n':
          onWrite()
          break
        default:
          return
      }
      event.preventDefault()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [navigate, onWrite])

  return null
}
