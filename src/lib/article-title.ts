const plain = (text: string) =>
  text
    .replace(/[#*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()

/** Many writers start the text with its own title, which Halo already shows above it. */
export function withoutRepeatedTitle(content: string, title: string) {
  const first = content.match(/^\s*(?:#\s+(.+?)[ \t]*#*|(.+)\n=+)[ \t]*(?:\n|$)/)
  if (!first || !title || plain(first[1] ?? first[2]) !== plain(title)) return content
  return content.slice(first[0].length)
}
