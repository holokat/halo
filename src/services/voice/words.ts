export type TVoiceWord = { text: string; join?: boolean }

export type TSpoken = {
  text: string
  /** It carries on the word before it, as in languages written without spaces. */
  joined: boolean
}

export function joinWords(words: TVoiceWord[]): TSpoken {
  return {
    text: words.map((word, i) => (i && !word.join ? ' ' : '') + word.text).join(''),
    joined: !!words[0]?.join
  }
}

/** What to type so that spoken words follow the text before them naturally. */
export function afterText(before: string, { text, joined }: TSpoken) {
  return joined || !before || /[\s([{"'“‘«]$/.test(before) ? text : ` ${text}`
}
