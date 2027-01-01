import { BoundedMap } from '@/lib/bounded-map'
import { Event, validateEvent, verifiedSymbol, verifyEvent as verifyEventInJs } from 'nostr-tools'

const HEX_64 = /^[0-9a-f]{64}$/
const HEX_128 = /^[0-9a-f]{128}$/

/** The fast check trusts the shape of what it is given, so the shape is checked first. */
const isWellFormed = (event: Event) =>
  HEX_64.test(event.id) &&
  HEX_64.test(event.pubkey) &&
  HEX_128.test(event.sig) &&
  Number.isInteger(event.kind) &&
  Number.isInteger(event.created_at) &&
  validateEvent(event)

type TNativeVerify = (event: Event) => void

let verifyNatively: TNativeVerify | undefined
let loading: Promise<void> | undefined

/**
 * Checking signatures is the heaviest thing the app does while notes arrive. The WebAssembly
 * build does the same check several times faster; until it is ready the JavaScript one is used.
 */
export function loadFastVerify() {
  loading ??= import('nostr-wasm/gzipped')
    .then(({ initNostrWasm }) => initNostrWasm())
    .then((wasm) => {
      verifyNatively = (event) => wasm.verifyEvent(event)
    })
    .catch(() => {
      // Old browser or blocked WebAssembly: the JavaScript check keeps working.
    })
  return loading
}

export function verifyEvent(event: Event): event is Event & { [verifiedSymbol]: true } {
  const known = (event as { [verifiedSymbol]?: boolean })[verifiedSymbol]
  if (typeof known === 'boolean') return known

  const twin = checked.get(event.id)
  if (twin && isSameEvent(twin, event)) {
    ;(event as { [verifiedSymbol]?: boolean })[verifiedSymbol] = true
    return true
  }

  const valid = check(event)
  if (valid) checked.set(event.id, event)
  return valid
}

/** The same note comes from several relays. An exact copy of a checked one needs no second check. */
const checked = new BoundedMap<string, Event>(4000)

function isSameEvent(a: Event, b: Event) {
  return (
    a.sig === b.sig &&
    a.content === b.content &&
    a.pubkey === b.pubkey &&
    a.created_at === b.created_at &&
    a.kind === b.kind &&
    JSON.stringify(a.tags) === JSON.stringify(b.tags)
  )
}

function check(event: Event) {
  if (!verifyNatively) return verifyEventInJs(event)

  let valid = false
  try {
    // Throws when the id does not match the content or the signature is wrong.
    if (isWellFormed(event)) {
      verifyNatively(event)
      valid = true
    }
  } catch {
    valid = false
  }
  ;(event as { [verifiedSymbol]?: boolean })[verifiedSymbol] = valid
  return valid
}
