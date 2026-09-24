import { DiskController } from '../hardware/disk-controller.js'
import type { DiskIORequest, SystemConfig } from '../types/index.js'
import { TwoSegmentLRUCache } from './cache/two-segment-lru-cache.js'
import { ProcessManager } from './process-manager.js'
import type { Process } from './process.js'

export class IOManager {
  constructor(
    private cache: TwoSegmentLRUCache,
    private diskController: DiskController,
    private processManager: ProcessManager,
    private config: SystemConfig
  ) {}

  public handleSyscallLookup(
    proc: Process,
    op: { type: 'r' | 'w'; sector: number }
  ): void {
    const isReturningFromDisk = proc.isResumingFromIO
    const found = this.cache.find(op.sector, !isReturningFromDisk)
    proc.isResumingFromIO = false

    if (found) {
      console.log(
        `CACHE: Buffer (${found.track}:${found.sector}) found in cache`
      )
      this.cache.printState()
      console.log()

      if (op.type === 'w') {
        found.isDirty = true
        console.log(
          `SCHEDULER: Process \`${proc.id}\` modified buffer (${found.track}:${found.sector})\n`
        )
      }

      proc.state = 'READY'
      if (op.type === 'r') {
        proc.subStep = 'POST_READ'
      } else {
        proc.advanceToNextOp()
      }
      return
    }

    console.log(`CACHE: Buffer for sector ${op.sector} not found in cache`)

    if (this.diskController.activeRequest?.sector === op.sector) {
      console.log(`SCHEDULER: But this buffer is scheduled for I/O (READ)`)
      this.diskController.activeRequest.waitingProcesses.push(proc.id)
      this.processManager.blockProcess(proc.id)
      console.log(`SCHEDULER: Block process \`${proc.id}\`\n`)
      return
    }

    if (this.cache.totalSize >= this.config.buffers_num) {
      const evicted = this.cache.evict()
      if (evicted) {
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
          this.diskController.schedule({
            track: evicted.track,
            sector: evicted.sector,
            type: 'WRITE',
            triggerProcess: proc.id,
            waitingProcesses: [proc.id]
          })
          this.processManager.blockProcess(proc.id)
          console.log(`SCHEDULER: Block process \`${proc.id}\``)
          return
        } else {
          console.log(`SCHEDULER: This buffer was not modified, will reuse it`)
        }
      }
    } else {
      console.log(`CACHE: Get free buffer`)
    }

    const track = Math.floor(op.sector / this.config.sectors_per_track)
    this.diskController.schedule({
      track,
      sector: op.sector,
      type: 'READ',
      triggerProcess: proc.id,
      waitingProcesses: [proc.id]
    })
    this.processManager.blockProcess(proc.id)
    console.log(`SCHEDULER: Block process \`${proc.id}\``)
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
