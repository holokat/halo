const WRITE_AFTER_MS = 300

/** Somebody who pasted a private key by mistake should not find it saved as well. */
const isSecret = (text: string) => /nsec1[a-z0-9]{20}/i.test(text)

/**
 * A Map that is still there after the page reloads, for words that are not sent yet. It belongs to
 * this tab only, so two tabs never write over each other, and it is gone when the tab is closed.
 */
export class KeptMap<TValue> extends Map<string, TValue> {
  private timer?: ReturnType<typeof setTimeout>
  private readonly name: string

  constructor(name: string) {
    super()
    this.name = `halo:kept:${name}`
    try {
      const kept: [string, TValue][] = JSON.parse(sessionStorage.getItem(this.name) ?? '[]')
      kept.forEach(([key, value]) => super.set(key, value))
    } catch {
      // Broken or not allowed: start empty.
    }
    if (typeof window === 'undefined') return
    window.addEventListener('pagehide', this.write)
  }

  set(key: string, value: TValue) {
    super.set(key, value)
    this.writeSoon()
    return this
  }

  delete(key: string) {
    const isDeleted = super.delete(key)
    if (isDeleted) this.writeSoon()
    return isDeleted
  }

  private writeSoon() {
    clearTimeout(this.timer)
    this.timer = setTimeout(this.write, WRITE_AFTER_MS)
  }

  private write = () => {
    clearTimeout(this.timer)
    try {
      const kept = Array.from(this.entries()).filter(
        ([, value]) => !isSecret(JSON.stringify(value))
      )
      if (kept.length) sessionStorage.setItem(this.name, JSON.stringify(kept))
      else sessionStorage.removeItem(this.name)
    } catch {
      // No room or not allowed. It still lasts as long as the page does.
    }
  }
}
