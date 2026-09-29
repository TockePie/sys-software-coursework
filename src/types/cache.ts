import type { CacheBuffer } from '@/kernel/cache/cache-buffer.js'

export interface ICache {
  readonly totalSize: number

  find(sector: number, touch?: boolean): CacheBuffer | null
  add(track: number, sector: number, isDirty?: boolean): CacheBuffer
  evict(): CacheBuffer | null
  getAllBuffers(): CacheBuffer[]
  printState(): void
}
