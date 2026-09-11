/**
 * Елемент буферного кешу
 */
export interface CacheBuffer {
  track: number;
  sector: number;
  isDirty: boolean;
}
