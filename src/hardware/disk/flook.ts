import type {
  DiskIORequest,
  DiskMoveDecision,
  HeadDirection
} from '../../types/index.js'
import { BaseDiskScheduler } from './scheduler.js'
import { formatBuffers } from './utils/format-buffers.js'

export class FlookScheduler extends BaseDiskScheduler {
  public readonly name = 'FLOOK'
  public queue1: DiskIORequest[] = []
  public queue2: DiskIORequest[] = []
  public direction: HeadDirection = 'OUT'

  public schedule(req: DiskIORequest) {
    const targetQueue =
      !this.activeBuffer && !this.queue1.length ? this.queue1 : this.queue2
    targetQueue.push(req)
    targetQueue.sort((a, b) => a.sector - b.sector)
  }

  public next(currentTrack: number): DiskMoveDecision | null {
    if (!this.queue1.length) {
      if (!this.queue2.length) return null
      this.queue1 = this.queue2
      this.queue2 = []
    }

    let eligible = this.queue1.filter((r) =>
      this.direction === 'OUT'
        ? r.track >= currentTrack
        : r.track <= currentTrack
    )

    if (!eligible.length) {
      this.direction = this.direction === 'OUT' ? 'IN' : 'OUT'
      eligible = this.queue1
    }

    const nextReq = (
      this.direction === 'OUT' ? eligible[0] : eligible[eligible.length - 1]
    )!
    const description = `(next buffer for ${this.direction} direction)`

    this.queue1.splice(this.queue1.indexOf(nextReq), 1)
    this.activeBuffer = nextReq

    const move = this.evaluateMove(currentTrack, nextReq.track)
    this.logMoveDecision(currentTrack, nextReq, description, move)
    this.printState()

    return {
      request: nextReq,
      seekTime: move.bestTime,
      description
    }
  }

  public complete(_req: DiskIORequest) {
    this.activeBuffer = null
  }

  public hasWork() {
    return Boolean(
      this.queue1.length || this.queue2.length || this.activeBuffer
    )
  }

  public printState() {
    console.log(`DRIVER: Device strategy FLOOK:`)
    if (this.activeBuffer) {
      console.log(
        `    Active buffer (${this.activeBuffer.track}:${this.activeBuffer.sector})`
      )
    }
    console.log(`    Schedule queue 1 [${formatBuffers(this.queue1)}]`)
    console.log(`    Schedule queue 2 [${formatBuffers(this.queue2)}]`)
  }
}
