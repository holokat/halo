import { TOwnListResult } from '@/services/client/own-list'
import { toast } from 'sonner'

/** Somebody chose not to go on. That is an answer, not a failure worth complaining about. */
export class CancelledError extends Error {}

/** Tells what went wrong, unless they stopped it themselves. */
export function complain(label: string, error: unknown) {
  if (error instanceof CancelledError) return
  const reason = error instanceof Error ? error.message : ''
  toast.error(reason ? `${label}: ${reason}` : label)
}

export type TConfirm = { title: string; text?: string; yes: string }
export type TAskText = { title: string; label: string; yes: string; isSecret?: boolean }
export type TAskName = {
  /** What they are called already, in the extension they signed in with. */
  name: string
}
export type TAskRelays = {
  result: TOwnListResult
  /** Looks for the list once more. */
  retry: () => Promise<TOwnListResult>
}

export type TQuestion =
  | ({ kind: 'confirm'; answer: (yes: boolean) => void } & TConfirm)
  | ({ kind: 'text'; answer: (text: string | null) => void } & TAskText)
  | ({ kind: 'name'; answer: (name: string | null) => void } & TAskName)
  | ({ kind: 'relays'; answer: (found: Pick<TOwnListResult, 'event'> | null) => void } & TAskRelays)

let questions: TQuestion[] = []
const listeners = new Set<() => void>()

function update(next: TQuestion[]) {
  questions = next
  listeners.forEach((listener) => listener())
}

export const askStore = {
  subscribe: (listener: () => void) => {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
  /** One at a time, in the order they were asked. */
  current: () => questions[0]
}

function put<T>(build: (answer: (value: T) => void) => TQuestion) {
  return new Promise<T>((resolve) => {
    const question: TQuestion = build((value) => {
      update(questions.filter((one) => one !== question))
      resolve(value)
    })
    update([...questions, question])
  })
}

/** Halo's own window in place of the browser's `confirm`. */
export const askConfirm = (ask: TConfirm) =>
  put<boolean>((answer) => ({ kind: 'confirm', answer, ...ask }))

/** Halo's own window in place of the browser's `prompt`. */
export const askText = (ask: TAskText) =>
  put<string | null>((answer) => ({ kind: 'text', answer, ...ask }))

/** When somebody has no profile yet, so nobody can see who they are. */
export const askName = (ask: TAskName) =>
  put<string | null>((answer) => ({ kind: 'name', answer, ...ask }))

/** When too few relays answered to know whether somebody already has this list. */
export const askRelays = (ask: TAskRelays) =>
  put<Pick<TOwnListResult, 'event'> | null>((answer) => ({ kind: 'relays', answer, ...ask }))
