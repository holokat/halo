import { strangerFeatures, type StrangerNote, type StrangerProfile } from './stranger-features'
import source from './stranger-model.json'
import { readTextModel, textScore } from './stranger-text'
import { scoreTrees, type Tree } from './spam-trees'

/**
 * Judges somebody nobody vouches for by how they write and behave, with a model trained on thousands of accounts.
 * There are no word lists and no rules: one learned layer reads the text, another weighs it together with how often
 * somebody repeats themselves, how fast they write, whom they write to, and what their profile looks like.
 */
const text = readTextModel(source.text)
const trees = source.trees as Tree[]
const cuts = source.cuts as [notes: number, score: number][]
const MOST_NOTES = 30

/** With fewer notes to go by the model has to be surer. */
function cutFor(notes: number) {
  const size = Math.log(Math.max(1, notes))
  for (let i = 1; i < cuts.length; i++) {
    const [low, high] = [Math.log(cuts[i - 1][0]), Math.log(cuts[i][0])]
    if (size <= high)
      return cuts[i - 1][1] + ((cuts[i][1] - cuts[i - 1][1]) * (size - low)) / (high - low)
  }
  return cuts[cuts.length - 1][1]
}

/** `vouches` is how many of the people you follow follow them. */
export function judgeStranger(
  all: readonly StrangerNote[],
  profile: StrangerProfile,
  vouches: number
) {
  const notes = [...all].sort((a, b) => b.created_at - a.created_at).slice(0, MOST_NOTES)
  if (!notes.length) return { score: 0, isSpam: false }
  const scores = notes.map((note) => Math.fround(textScore(text, note.content)))
  const values = strangerFeatures(
    notes,
    profile,
    vouches,
    scores,
    profile.about ? textScore(text, profile.about) : 0
  )
  const score = scoreTrees(trees, new Map(values.map((value, index) => [index, value])))
  return { score, isSpam: score > cutFor(notes.length) }
}
