import type { ICache } from '@/types/cache.js'

import type { CacheBuffer } from './cache-buffer.js'

export class TwoSegmentLRUCache implements ICache {
  private seg1 = new Map<number, CacheBuffer>()
  private seg2 = new Map<number, CacheBuffer>()

  constructor(private readonly maxSeg2: number) {}

  public get totalSize() {
    return this.seg1.size + this.seg2.size
  }

  private touch(
    map: Map<number, CacheBuffer>,
    sector: number,
    buf: CacheBuffer
  ) {
    map.delete(sector)
    map.set(sector, buf)
  }

  public find(sector: number, touch = true) {
    const b2 = this.seg2.get(sector)
    if (b2) {
      if (touch) this.touch(this.seg2, sector, b2)
      return b2
    }

    const b1 = this.seg1.get(sector)
    if (b1) {
      if (touch) {
        this.seg1.delete(sector)
        this.seg2.set(sector, b1)

        if (this.seg2.size > this.maxSeg2) {
          const lruKey = this.seg2.keys().next().value
          if (lruKey !== undefined) {
            const overflow = this.seg2.get(lruKey)
            if (overflow) {
              this.seg2.delete(lruKey)
              this.seg1.set(lruKey, overflow)
            }
          }
        }
      }
      return b1
    }

    return null
  }

  public add(track: number, sector: number, isDirty = false) {
    const buf: CacheBuffer = { track, sector, isDirty }
    this.touch(this.seg1, sector, buf)
    return buf
  }

  public evict() {
    const targetMap = this.seg1.size > 0 ? this.seg1 : this.seg2
    const lruKey = targetMap.keys().next().value

    if (lruKey === undefined) return null

    const buf = targetMap.get(lruKey)!
    targetMap.delete(lruKey)
    return buf
  }

  public getAllBuffers() {
    return [...this.seg1.values(), ...this.seg2.values()]
  }

  public printState() {
    console.log(`CACHE: Buffer cache LRU (list2_n ${this.maxSeg2}):`)
    console.log(`    List 1 [${TwoSegmentLRUCache.fmt(this.seg1)}]`)
    console.log(`    List 2 [${TwoSegmentLRUCache.fmt(this.seg2)}]`)
  }

  private static fmt(map: Map<number, CacheBuffer>): string {
    return Array.from(map.values())
      .map((b) => `(${b.track}:${b.sector})`)
      .join(', ')
  }
}
