import type { CacheBuffer } from '../types/index.js'

export class TwoSegmentLRUCache {
  private segment1 = new Map<number, CacheBuffer>()
  private segment2 = new Map<number, CacheBuffer>()

  private readonly maxTotalBuffers: number
  private readonly maxList2Buffers: number

  constructor(maxTotalBuffers: number, maxList2Buffers: number) {
    if (maxList2Buffers > maxTotalBuffers) {
      throw new Error('maxList2Buffers cannot exceed maxTotalBuffers')
    }
    this.maxTotalBuffers = maxTotalBuffers
    this.maxList2Buffers = maxList2Buffers
  }

  public get totalSize(): number {
    return this.segment1.size + this.segment2.size
  }

  public find(sector: number, touch = true): CacheBuffer | null {
    // 1. Пошук у Segment 2 (часто використовувані)
    const buf2 = this.segment2.get(sector)
    if (buf2) {
      if (touch) {
        // Оновлюємо позицію (переносимо в кінець як MRU)
        this.segment2.delete(sector)
        this.segment2.set(sector, buf2)
      }
      return buf2
    }

    // 2. Пошук у Segment 1 (нові / одноразові)
    const buf1 = this.segment1.get(sector)
    if (buf1) {
      if (touch) {
        // Промоутимо елемент у Segment 2
        this.segment1.delete(sector)
        this.segment2.set(sector, buf1)

        // Якщо Segment 2 переповнився — витісняємо найстаріший (LRU) назад у Segment 1
        if (this.segment2.size > this.maxList2Buffers) {
          const lruKey = this.segment2.keys().next().value!
          const overflow = this.segment2.get(lruKey)!
          this.segment2.delete(lruKey)

          // Повертаємо витіснений елемент як найновіший у Segment 1
          this.segment1.set(lruKey, overflow)
        }
      }
      return buf1
    }

    return null
  }

  public add(
    track: number,
    sector: number,
    isDirty = false
  ): { buffer: CacheBuffer; evicted: CacheBuffer | null } {
    // Якщо елемент уже є, просто оновлюємо його стан і переміщуємо
    const existing = this.find(sector, true)
    if (existing) {
      existing.track = track
      existing.isDirty = isDirty
      return { buffer: existing, evicted: null }
    }

    // Автоматичне витіснення перед додаванням нового
    let evicted: CacheBuffer | null = null
    if (this.totalSize >= this.maxTotalBuffers) {
      evicted = this.evict()
    }

    const newBuffer: CacheBuffer = { track, sector, isDirty }
    this.segment1.set(sector, newBuffer)

    return { buffer: newBuffer, evicted }
  }

  public evict(): CacheBuffer | null {
    // Витіснення завжди відбувається з кінця Segment 1 (найстаріший елемент)
    const lruKey = this.segment1.keys().next().value
    if (lruKey !== undefined) {
      const buffer = this.segment1.get(lruKey)!
      this.segment1.delete(lruKey)
      return buffer
    }

    // Якщо Segment 1 порожній, витісняємо найстаріший із Segment 2
    const lruKey2 = this.segment2.keys().next().value
    if (lruKey2 !== undefined) {
      const buffer = this.segment2.get(lruKey2)!
      this.segment2.delete(lruKey2)
      return buffer
    }

    return null
  }

  public printState(): void {
    const fmt = (map: Map<number, CacheBuffer>) =>
      Array.from(map.values())
        .map((b) => `(${b.track}:${b.sector})`)
        .join(', ')

    console.log(`CACHE: Buffer cache LRU (list2_n ${this.maxList2Buffers}):`)
    console.log(`    List 1 [${fmt(this.segment1)}]`)
    console.log(`    List 2 [${fmt(this.segment2)}]`)
  }

  public getAllBuffers(): CacheBuffer[] {
    return [...this.segment1.values(), ...this.segment2.values()]
  }
}
