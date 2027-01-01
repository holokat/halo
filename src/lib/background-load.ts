let running = 0

/** True while code is being fetched ahead of time. Nobody is waiting for it, so it may fail. */
export const isLoadingInBackground = () => running > 0

/**
 * For a part that something else can do without, such as adding a file to a note. When it can't be
 * fetched the page stays as it is, and the one who asked says what went wrong.
 */
export async function loadWithoutReload<T>(load: () => Promise<T>) {
  running++
  try {
    return await load()
  } finally {
    running--
  }
}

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
