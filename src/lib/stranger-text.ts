import { textPieces } from './stranger-features'

/** The text layer: one small learned weight for each piece of writing. */
export type TextModel = { scale: number; bias: number; weights: Int8Array }

export function readTextModel(source: { scale: number; bias: number; weights: string }): TextModel {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const weights = new Int8Array(Math.floor((source.weights.replace(/=+$/, '').length * 3) / 4))
  let bits = 0,
    held = 0,
    at = 0
  for (const letter of source.weights) {
    const value = letters.indexOf(letter)
    if (value < 0) continue
    bits = (bits << 6) | value
    held += 6
    if (held >= 8) {
      held -= 8
      weights[at++] = (bits >> held) & 255
      bits &= (1 << held) - 1
    }
  }
  return { scale: source.scale, bias: source.bias, weights }
}

export function textScore(model: TextModel, content: string) {
  const pieces = textPieces(content)
  let sum = 0
  for (const piece of pieces) sum += model.weights[piece]
  return (sum * model.scale) / Math.sqrt(Math.max(1, pieces.length)) + model.bias
}
