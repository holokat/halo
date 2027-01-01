import { useEffect, useRef, useState } from 'react'

const places: object[] = []

/**
 * Files can be dropped anywhere on the page while something is being written. Without this, a drop
 * that misses makes the browser open the file and leave the note behind.
 */
export function useFileDrop(onFiles: (files: File[]) => void) {
  const [isOver, setIsOver] = useState(false)
  const handler = useRef(onFiles)
  handler.current = onFiles

  useEffect(() => {
    const place = {}
    places.push(place)
    let timer: ReturnType<typeof setTimeout> | undefined
    /** When two things are being written, the one opened last gets the files. */
    const isMine = (event: DragEvent) =>
      places[places.length - 1] === place && !!event.dataTransfer?.types.includes('Files')

    const over = (event: DragEvent) => {
      if (!isMine(event)) return
      event.preventDefault()
      event.stopPropagation()
      event.dataTransfer!.dropEffect = 'copy'
      setIsOver(true)
      // Browsers don't reliably say when a drag has left the window. They do stop reporting it.
      clearTimeout(timer)
      timer = setTimeout(() => setIsOver(false), 600)
    }
    const drop = (event: DragEvent) => {
      if (!isMine(event)) return
      event.preventDefault()
      event.stopPropagation()
      clearTimeout(timer)
      setIsOver(false)
      handler.current(Array.from(event.dataTransfer!.files))
    }

    window.addEventListener('dragenter', over, true)
    window.addEventListener('dragover', over, true)
    window.addEventListener('drop', drop, true)
    return () => {
      places.splice(places.indexOf(place), 1)
      clearTimeout(timer)
      window.removeEventListener('dragenter', over, true)
      window.removeEventListener('dragover', over, true)
      window.removeEventListener('drop', drop, true)
    }
  }, [])

  return isOver
}
