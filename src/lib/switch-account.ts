export type TSwitchProblem =
  | 'no-extension'
  | 'extension-elsewhere'
  | 'signer-silent'
  | 'wrong-password'
  | 'needs-password'
  | 'failed'

/** Why an account could not be switched to, in a form the window can explain. */
export class SwitchAccountError extends Error {
  constructor(
    readonly problem: TSwitchProblem,
    /** The account the browser extension is on instead. */
    readonly activePubkey?: string
  ) {
    super(problem)
    this.name = 'SwitchAccountError'
  }
}

export const SIGNER_ANSWERS_WITHIN_MS = 60_000

/** A signer app on a locked phone never answers, so stop waiting at some point. */
export function answerWithin<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new SwitchAccountError('signer-silent')), ms)
    promise.then(resolve, reject).finally(() => clearTimeout(timer))
  })
}
