/**
 * Форматування чисел з апострофом як роздільником тисяч (наприклад, 4'166)
 */
export function formatNumber(n: number): string {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, "'")
}
