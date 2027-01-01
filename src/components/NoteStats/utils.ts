export function formatCount(count?: number) {
  if (count === undefined || count <= 0) return ''
  if (count >= 10_000) return `${Math.round(count / 1000)}k`
  if (count >= 1000) return `${(count / 1000).toFixed(1).replace('.0', '')}k`
  return `${count}`
}
