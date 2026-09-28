export function formatList<T>(
  list: T[],
  formatItem: (item: T) => string
): string {
  if (list.length === 0) return ''
  return list.map(formatItem).join(', ') + ', '
}
