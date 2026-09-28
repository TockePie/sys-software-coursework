import { formatNumber } from './format-number.js'

/**
 * Форматування чисел з апострофом як роздільником тисяч (наприклад, 4'166 us)
 */
export function formatUs(us: number): string {
  return `${formatNumber(us)} us`
}
