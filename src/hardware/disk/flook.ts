import {
  HeadDirection,
  type DiskIORequest,
  type DiskMoveDecision
} from '@/types/index.js'
import { formatList } from '@/utils/format-list.js'

import { BaseDiskScheduler } from './scheduler.js'

const SCHEDULER_NAME = 'FLOOK'

const createDirectionDescription = (dir: HeadDirection): string =>
  `(next buffer for ${dir} direction)`

const pickBoundaryRequest = (
  list: DiskIORequest[],
  direction: HeadDirection
): DiskIORequest => {
  const req = direction === HeadDirection.OUT ? list[0] : list[list.length - 1]
  if (!req) {
    throw new Error('Cannot pick boundary request from an empty list')
  }
  return req
}

export class FlookScheduler extends BaseDiskScheduler {
  public readonly name = SCHEDULER_NAME
  public queue1: DiskIORequest[] = []
  public queue2: DiskIORequest[] = []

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
      this.direction === HeadDirection.OUT
        ? r.track >= currentTrack
        : r.track <= currentTrack
    )

    if (eligible.length === 0) {
      this.direction =
        this.direction === HeadDirection.OUT
          ? HeadDirection.IN
          : HeadDirection.OUT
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

    const queue1String = formatList(
      this.queue1,
      (req) => `(${req.track}:${req.sector})`
    )
    console.log(`    Schedule queue 1 [${queue1String}]`)

    const queue2String = formatList(
      this.queue2,
      (req) => `(${req.track}:${req.sector})`
    )
    console.log(`    Schedule queue 2 [${queue2String}]`)
  }
}
