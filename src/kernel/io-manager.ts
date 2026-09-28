import { DiskController } from '@/hardware/disk-controller.js'
import {
  ProcessState,
  ProcessSubStep,
  type DiskIORequest,
  type IOOperation,
  type IProcess,
  type SystemConfig
} from '@/types/index.js'

import type { CacheBuffer } from './cache/cache-buffer.js'
import { TwoSegmentLRUCache } from './cache/two-segment-lru-cache.js'
import { ProcessManager } from './process-manager.js'

export class IOManager {
  constructor(
    private cache: TwoSegmentLRUCache,
    private diskController: DiskController,
    private processManager: ProcessManager,
    private config: SystemConfig
  ) {}

  public handleSyscallLookup(proc: IProcess, op: IOOperation): void {
    const isReturningFromDisk = proc.isResumingFromIO
    const found = this.cache.find(op.sector, !isReturningFromDisk)
    proc.isResumingFromIO = false

    if (found) {
      this.handleCacheHit(proc, op, found)
    } else {
      this.handleCacheMiss(proc, op)
    }
  }

  private handleCacheHit(
    proc: IProcess,
    op: IOOperation,
    buffer: CacheBuffer
  ): void {
    console.log(
      `CACHE: Buffer (${buffer.track}:${buffer.sector}) found in cache`
    )
    this.cache.printState()

    if (op.type === 'w') {
      buffer.isDirty = true
      console.log(
        `SCHEDULER: Process \`${proc.id}\` modified buffer (${buffer.track}:${buffer.sector})\n`
      )
    }

    proc.state = ProcessState.READY
    if (op.type === 'r') {
      proc.subStep = ProcessSubStep.POST_READ
    } else {
      proc.advanceToNextOp()
    }
  }

  private handleCacheMiss(proc: IProcess, op: IOOperation): void {
    console.log(`CACHE: Buffer for sector ${op.sector} not found in cache`)

    if (this.diskController.activeRequest?.sector === op.sector) {
      this.blockAndWait(
        proc,
        op.sector,
        `But this buffer is scheduled for I/O (READ)`
      )
      return
    }

    if (this.cache.totalSize >= this.config.buffers_num) {
      this.handleCacheEviction(proc, op)
    } else {
      console.log(`CACHE: Get free buffer`)
      this.scheduleDiskRead(proc, op.sector)
    }
  }

  private handleCacheEviction(proc: IProcess, op: IOOperation): void {
    const evicted = this.cache.evict()
    if (!evicted) return

    console.log(
      `CACHE: Buffer (${evicted.track}:${evicted.sector}) removed from cache`
    )
    this.cache.printState()

    if (evicted.isDirty) {
      console.log(`SCHEDULER: This buffer was modified, will write it`)
      this.diskController.pendingWriteBackTarget = {
        sector: op.sector,
        processId: proc.id
      }
      this.scheduleDiskWrite(proc, evicted.track, evicted.sector)
    } else {
      console.log(`SCHEDULER: This buffer was not modified, will reuse it`)
      this.scheduleDiskRead(proc, op.sector)
    }
  }

  private scheduleDiskRead(proc: IProcess, sector: number): void {
    const track = Math.floor(sector / this.config.sectors_per_track)
    this.diskController.schedule({
      track,
      sector,
      type: 'READ',
      triggerProcess: proc.id,
      waitingProcesses: [proc.id]
    })
    this.blockAndWait(proc, sector, `Block process \`${proc.id}\``)
  }

  private scheduleDiskWrite(
    proc: IProcess,
    track: number,
    sector: number
  ): void {
    this.diskController.schedule({
      track,
      sector,
      type: 'WRITE',
      triggerProcess: proc.id,
      waitingProcesses: [proc.id]
    })
    this.blockAndWait(proc, sector, `Block process \`${proc.id}\``)
  }

  private blockAndWait(
    proc: IProcess,
    sector: number,
    logMessage: string
  ): void {
    if (this.diskController.activeRequest?.sector === sector) {
      this.diskController.activeRequest.waitingProcesses.push(proc.id)
    }
    this.processManager.blockProcess(proc.id)
    console.log(`SCHEDULER: ${logMessage}\n`)
  }

  public onDiskInterrupt(req: DiskIORequest): void {
    if (req.type === 'WRITE' && this.diskController.pendingWriteBackTarget) {
      const target = this.diskController.pendingWriteBackTarget
      this.diskController.pendingWriteBackTarget = null

      const track = Math.floor(target.sector / this.config.sectors_per_track)
      this.diskController.schedule({
        track,
        sector: target.sector,
        type: 'READ',
        triggerProcess: target.processId,
        waitingProcesses: [target.processId]
      })
    } else {
      req.waitingProcesses.forEach((pid, index) => {
        console.log(`SCHEDULER: Wake up process \`${pid}\``)
        this.processManager.wakeProcess(pid, index === 0)
      })
      this.cache.add(req.track, req.sector, false)
      console.log(`CACHE: Buffer (${req.track}:${req.sector}) added to cache`)
      this.cache.printState()
    }
  }
}
