export type Tree = [
  nodes: [feature: number, threshold: number, left: number, right: number][],
  leaves: number[]
]

// The training matrix uses float32. Match its rounding before comparing a split.
export function scoreTrees(trees: readonly Tree[], features: ReadonlyMap<number, number>) {
  let margin = 0
  for (const [nodes, leaves] of trees) {
    let i = 0
    while (i >= 0) {
      const [key, threshold, left, right] = nodes[i]
      i = Math.fround(features.get(key) ?? 0) <= threshold ? left : right
    }
    margin += leaves[-i - 1]
  }
  return 1 / (1 + Math.exp(-margin))
}
