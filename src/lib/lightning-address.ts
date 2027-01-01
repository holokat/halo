/** name@domain, as wallets give it out. Case and a pasted "lightning:" make no difference. */
export function normalizeLightningAddress(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const address = value
    .trim()
    .replace(/^lightning:/i, '')
    .toLowerCase()
  return /^[a-z0-9._+-]+@([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(address)
    ? address
    : undefined
}
