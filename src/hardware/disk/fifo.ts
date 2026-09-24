import type { DiskIORequest } from '../../types/disk-io-request.js'
import type { DiskMoveDecision } from '../../types/disk-move-decision.js'
import { BaseDiskScheduler } from './scheduler.js'
import { formatBuffers } from './utils/format-buffers.js'

export class FifoScheduler extends BaseDiskScheduler {
  public readonly name = 'FIFO'
  public queue: DiskIORequest[] = []

  public schedule(req: DiskIORequest) {
    this.queue.push(req)
  }

  public next(currentTrack: number): DiskMoveDecision | null {
    const nextReq = this.queue.shift()
    if (!nextReq) return null

    this.activeBuffer = nextReq
    this.printState()

    const move = this.evaluateMove(currentTrack, nextReq.track)
    this.logMoveDecision(currentTrack, nextReq, '(next buffer in queue)', move)

    return {
      request: nextReq,
      seekTime: move.bestTime,
      description: '(next buffer in queue)'
    }
  }

  public complete(_req: DiskIORequest) {
    this.activeBuffer = null
  }

  public hasWork() {
    return Boolean(this.queue.length || this.activeBuffer)
  }

  public printState() {
    console.log(`DRIVER: Device strategy FIFO:`)
    if (this.activeBuffer) {
      console.log(
        `    Active buffer (${this.activeBuffer.track}:${this.activeBuffer.sector})`
      )
    }
    console.log(`    Schedule queue [${formatBuffers(this.queue)}]`)
  }
}
