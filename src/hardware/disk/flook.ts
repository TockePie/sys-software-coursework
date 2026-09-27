import type {
  DiskIORequest,
  DiskMoveDecision,
  HeadDirection
} from '@/types/index.js'

import { BaseDiskScheduler } from './scheduler.js'
import { formatBuffers } from './utils/format-buffers.js'

const SCHEDULER_NAME = 'FLOOK'

const DIRECTION = {
  OUT: 'OUT',
  IN: 'IN'
} as const satisfies Record<string, HeadDirection>

const createDirectionDescription = (dir: HeadDirection): string =>
  `(next buffer for ${dir} direction)`

const pickBoundaryRequest = (
  list: DiskIORequest[],
  direction: HeadDirection
): DiskIORequest =>
  (direction === DIRECTION.OUT ? list[0] : list[list.length - 1])!

export class FlookScheduler extends BaseDiskScheduler {
  public readonly name = SCHEDULER_NAME
  public queue1: DiskIORequest[] = []
  public queue2: DiskIORequest[] = []
  public direction: HeadDirection = DIRECTION.OUT

  public schedule(req: DiskIORequest): void {
    const isPrimaryIdle = !this.activeBuffer && this.queue1.length === 0
    const targetQueue = isPrimaryIdle ? this.queue1 : this.queue2

    targetQueue.push(req)
    targetQueue.sort((a, b) => a.sector - b.sector)
  }

  public next(currentTrack: number): DiskMoveDecision | null {
    if (this.queue1.length === 0) {
      if (this.queue2.length === 0) return null
      this.queue1 = this.queue2
      this.queue2 = []
    }

    let eligible = this.queue1.filter((r) =>
      this.direction === DIRECTION.OUT
        ? r.track >= currentTrack
        : r.track <= currentTrack
    )

    if (eligible.length === 0) {
      this.direction =
        this.direction === DIRECTION.OUT ? DIRECTION.IN : DIRECTION.OUT
      eligible = this.queue1
    }

    const nextReq = pickBoundaryRequest(eligible, this.direction)
    const description = createDirectionDescription(this.direction)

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

  public complete(_req: DiskIORequest): void {
    this.activeBuffer = null
  }

  public hasWork() {
    return Boolean(
      this.queue1.length || this.queue2.length || this.activeBuffer
    )
  }

  public printState(): void {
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
