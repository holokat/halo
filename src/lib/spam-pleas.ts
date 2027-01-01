import type { SpamInput } from './halo-spam-features'
import model from './halo-spam-pleas.json'
import { Plea, isPlea, pleaFeatures } from './spam-plea-features'
import { scoreTrees, type Tree } from './spam-trees'

const trees = model.trees as Tree[]

export function scorePlea(note: SpamInput) {
  const features = pleaFeatures(note)
  return features && isPlea(features) ? scoreTrees(trees, features) : 0
}

export function isMoneyPlea(note: SpamInput) {
  const features = pleaFeatures(note)
  if (!features || !isPlea(features)) return false
  // Nobody asks the same strangers for the same amount this many times in one honest note.
  const relentless =
    features.has(Plea.solicitation) &&
    features.has(Plea.money) &&
    (features.get(Plea.repetition) ?? 0) >= 0.35
  return relentless || scoreTrees(trees, features) >= model.threshold
}
