import {
  ComponentType,
  forwardRef,
  ForwardRefExoticComponent,
  lazy,
  ReactNode,
  RefAttributes,
  Suspense,
  useState
} from 'react'

const RETRY_AFTER_MS = 800

type TLoader<P> = () => Promise<{ default: ComponentType<P> }>
export type TLazyPart<P, R = unknown> = ForwardRefExoticComponent<
  P & RefAttributes<R>
> & { preload: () => Promise<unknown> }

/**
 * A component whose code is fetched the first time it is needed, with its own fallback so the
 * rest of the screen stays put. `preload` fetches it early, without rendering anything.
 */
export function lazyPart<P extends object, R = unknown>(
  load: TLoader<P>,
  fallback: ReactNode = null
): TLazyPart<P, R> {
  let promise: ReturnType<TLoader<P>> | undefined
  const loadOnce = () =>
    (promise ??= load()
      .then((module) => {
        if (!module) throw new Error('This part of Halo could not be loaded')
        return module
      })
      .catch((error) => {
        // Offline or mid-update: let the next attempt try again.
        promise = undefined
        throw error
      }))
  const loadToShow = () =>
    loadOnce().catch(async () => {
      await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS))
      return loadOnce().catch((error) => {
        // React remembers a failure for good, so the next time it opens it needs a new part.
        Part = lazy(loadToShow) as unknown as ComponentType<any>
        throw error
      })
    })
  let Part = lazy(loadToShow) as unknown as ComponentType<any>
  const Lazy = forwardRef<R, P>((props, ref) => {
    const [Shown] = useState(() => Part)
    return (
      <Suspense fallback={fallback}>
        <Shown {...props} ref={ref} />
      </Suspense>
    )
  }) as unknown as TLazyPart<P, R>
  Lazy.preload = () => loadOnce().catch(() => undefined)
  return Lazy
}
