import type { CacheBuffer } from "../types/index.js";

export class TwoSegmentLRUCache {
  public list1: CacheBuffer[] = [];
  public list2: CacheBuffer[] = [];

  private maxTotalBuffers: number;
  private maxList2Buffers: number;

  constructor(maxTotalBuffers: number, maxList2Buffers: number) {
    this.maxTotalBuffers = maxTotalBuffers;
    this.maxList2Buffers = maxList2Buffers;
  }

  public get totalSize(): number {
    return this.list1.length + this.list2.length;
  }

  public find(sector: number, touch = true): CacheBuffer | null {
    const idx2 = this.list2.findIndex((b) => b.sector === sector);
    if (idx2 !== -1) {
      if (touch) {
        const [buf] = this.list2.splice(idx2, 1);
        this.list2.unshift(buf);
        return buf;
      }
      return this.list2[idx2];
    }

    const idx1 = this.list1.findIndex((b) => b.sector === sector);
    if (idx1 !== -1) {
      if (touch) {
        const [buf] = this.list1.splice(idx1, 1);
        this.list2.unshift(buf);
        if (this.list2.length > this.maxList2Buffers) {
          const overflow = this.list2.pop()!;
          this.list1.unshift(overflow);
        }
        return buf;
      }
      return this.list1[idx1];
    }

    return null;
  }

  public add(track: number, sector: number, isDirty = false): CacheBuffer {
    const newBuffer: CacheBuffer = { track, sector, isDirty };
    this.list1.unshift(newBuffer);
    return newBuffer;
  }

  public evict(): CacheBuffer | null {
    if (this.totalSize >= this.maxTotalBuffers) {
      return this.list1.pop() || null;
    }
    return null;
  }

  public printState(): void {
    const fmt = (list: CacheBuffer[]) =>
      list.map((b) => `(${b.track}:${b.sector})`).join(", ") +
      (list.length ? ", " : "");

    console.log(`CACHE: Buffer cache LRU (list2_n ${this.maxList2Buffers}):`);
    console.log(`    List 1 [${fmt(this.list1)}]`);
    console.log(`    List 2 [${fmt(this.list2)}]`);
  }
}
