const canTake = (target: EventTarget | null) =>
  target instanceof Element &&
  !!target.closest('input, textarea, [contenteditable=""], [contenteditable="true"]')

/**
 * A file or link dropped where nothing takes it makes the browser open it instead of Halo. Places
 * that do take one handle it first, and mark it as handled.
 */
export function ignoreStrayDrops() {
  const ignore = (event: DragEvent) => {
    if (event.defaultPrevented || canTake(event.target)) return
    event.preventDefault()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'none'
  }
  window.addEventListener('dragover', ignore)
  window.addEventListener('drop', ignore)
}
