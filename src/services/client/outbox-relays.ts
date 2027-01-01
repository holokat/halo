/**
 * Choose which relays to ask for a list of people.
 *
 * The busiest relays come first until everyone is covered twice or `mainLimit` is reached.
 * After that a relay is only added when it reaches somebody no chosen relay does, so nobody is
 * dropped and the browser is not left opening dozens of connections for duplicates.
 */
export function pickOutboxRelays(
  authorsByRelay: Record<string, Set<string>>,
  mainLimit: number
): [relayUrl: string, authors: string[]][] {
  const remaining = new Map(Object.entries(authorsByRelay))
  const covered = new Map<string, number>()
  const picked: [string, string[]][] = []

  while (remaining.size > 0) {
    const wanted = picked.length < mainLimit ? 2 : 1
    let best: string | undefined
    let bestGain = 0
    remaining.forEach((authors, relayUrl) => {
      let gain = 0
      authors.forEach((author) => {
        const times = covered.get(author) ?? 0
        // Reaching someone for the first time matters more than reaching them again.
        if (times === 0) gain += 2
        else if (times < wanted) gain += 1
      })
      if (gain > bestGain) {
        best = relayUrl
        bestGain = gain
      }
    })
    if (!best) break

    const authors = remaining.get(best)!
    remaining.delete(best)
    picked.push([best, Array.from(authors)])
    authors.forEach((author) => covered.set(author, (covered.get(author) ?? 0) + 1))
  }

  return picked
}
