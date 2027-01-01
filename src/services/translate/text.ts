/**
 * Cuts text into the pieces worth translating and puts the translations back where they came from.
 * Line breaks, emoji and the spaces around words stay exactly as they were written.
 */
const BREAKS =
  /(\n+|(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200d|\ufe0f|\u20e3)+)/u
/** Quote marks, bullets and numbers at the start of a line are not part of its first sentence. */
const EDGES = /^([\s>•*–—-]*)([\s\S]*?)(\s*)$/

const isWorthIt = (text: string) => (text.match(/\p{L}/gu)?.length ?? 0) >= 2

export function splitText(text: string): { text: string; translate: boolean }[] {
  return text
    .split(BREAKS)
    .filter(Boolean)
    .flatMap((piece) => {
      if (!isWorthIt(piece)) return [{ text: piece, translate: false }]
      const [, before, words, after] = piece.match(EDGES)!
      return [
        { text: before, translate: false },
        { text: words, translate: true },
        { text: after, translate: false }
      ].filter(({ text }) => text)
    })
}

/** The pieces to translate in the first `limit` letters of a note. */
export function collectPieces(texts: string[], limit = Infinity): string[] {
  const pieces = new Set<string>()
  let length = 0
  for (const text of texts) {
    for (const piece of splitText(text)) {
      if (length >= limit) return [...pieces]
      length += piece.text.length
      if (piece.translate) pieces.add(piece.text)
    }
  }
  return [...pieces]
}

export const putTogether = (text: string, translated: Map<string, string>) =>
  splitText(text)
    .map((piece) => (piece.translate && translated.get(piece.text)) || piece.text)
    .join('')
