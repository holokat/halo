let running = 0

/** True while code is being fetched ahead of time. Nobody is waiting for it, so it may fail. */
export const isLoadingInBackground = () => running > 0

export async function loadInBackground(load: () => Promise<unknown>) {
  running++
  try {
    await load()
  } catch {
    // It is fetched again when it is needed.
  } finally {
    running--
  }
}
