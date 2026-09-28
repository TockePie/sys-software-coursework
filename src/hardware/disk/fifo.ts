import type { DiskIORequest, DiskMoveDecision } from '@/types/index.js'
import { formatList } from '@/utils/format-list.js'

import { BaseDiskScheduler } from './scheduler.js'

const SCHEDULER_NAME = 'FIFO'
const QUEUE_DECISION_DESCRIPTION = '(next buffer in queue)'

export class FifoScheduler extends BaseDiskScheduler {
  public readonly name = SCHEDULER_NAME
  public queue: DiskIORequest[] = []

  public schedule(req: DiskIORequest): void {
    this.queue.push(req)
  }

  public next(currentTrack: number): DiskMoveDecision | null {
    const nextReq = this.queue.shift()
    if (!nextReq) return null

    this.activeBuffer = nextReq
    this.printState()

    const move = this.evaluateMove(currentTrack, nextReq.track)
    this.logMoveDecision(
      currentTrack,
      nextReq,
      QUEUE_DECISION_DESCRIPTION,
      move
    )

    return {
      request: nextReq,
      seekTime: move.bestTime,
      description: QUEUE_DECISION_DESCRIPTION
    }
  }

  public complete(_req: DiskIORequest): void {
    this.activeBuffer = null
  }

  public hasWork() {
    return Boolean(this.queue.length || this.activeBuffer)
  }

  public printState(): void {
    console.log(`DRIVER: Device strategy FIFO:`)
    if (this.activeBuffer) {
      console.log(
        `    Active buffer (${this.activeBuffer.track}:${this.activeBuffer.sector})`
      )
    }

    const queueString = formatList(
      this.queue,
      (req) => `(${req.track}:${req.sector})`
    )
    console.log(`    Schedule queue [${queueString}}]`)
  }
}
