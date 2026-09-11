/**
 * Форматування чисел з апострофом як роздільником тисяч (наприклад, 4'166 us)
 */
export function formatUs(us: number): string {
  return us.toString().replace(/\B(?=(\d{3})+(?!\d))/g, "'") + " us";
}
