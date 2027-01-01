/** The file hash in a Blossom address: the last 64-character hex run in its path. */
export function getHashFromURL(url: string | URL) {
  const { pathname } = typeof url === 'string' ? new URL(url) : url
  const hashes = pathname.match(/[0-9a-f]{64}/gi)
  return hashes ? hashes[hashes.length - 1] : null
}
