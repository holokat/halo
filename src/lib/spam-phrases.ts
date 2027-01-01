import { murmurHash3 } from './nspam'

// Shared by the campaign trainer and local inference. Bound all work on relay input.
// Separate domains, repeated links and phrases so link frequency alone cannot hide a post.
export function spamPhrases(content: string) {
  const hosts = new Map<string, number>()
  const words =
    content
      .slice(0, 4096)
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\u200b-\u200f\ufeff]/gu, '')
      .replace(/https?:\/\/([a-z0-9.-]+)(?=[/?#\s]|$)\S*/gu, (_, host: string) => {
        hosts.set(host, (hosts.get(host) ?? 0) + 1)
        return ' '
      })
      .replace(/(?:nostr:)?(?:npub|nprofile|note|nevent|naddr)1[a-z0-9]+/gu, ' ')
      .replace(/\d+/gu, '0')
      .match(
        /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Arabic}\p{M}0_]{1,40}/gu
      )
      ?.slice(0, 180) ?? []
  const terms = new Set<number>()
  for (let i = 0; i < words.length; i++) {
    if (words[i].length >= 5) terms.add(murmurHash3(words[i]))
    if (i > 0) terms.add(murmurHash3(words[i - 1] + ' ' + words[i]))
    if (i > 1) terms.add(murmurHash3(words[i - 2] + ' ' + words[i - 1] + ' ' + words[i]))
  }
  if (/【[^】]{1,160}】/u.test(content.slice(0, 512))) terms.add(murmurHash3(':bracketed-title'))
  if (/\[\d+mb-\d+photos\]/iu.test(content.slice(0, 512))) terms.add(murmurHash3(':photo-pack'))
  return { terms, hosts }
}
