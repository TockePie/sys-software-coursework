import type {
  DiskIORequest,
  DiskMoveDecision,
  HeadDirection,
  SystemConfig
} from '@/types/index.js'

import { BaseDiskScheduler } from './scheduler.js'
import { formatBuffers } from './utils/format-buffers.js'

const SCHEDULER_NAME = 'LOOK'
const DEFAULT_TRACK_READ_MAX = 1
const NO_TRACK_RECORDED = -1

const DIRECTION = {
  OUT: 'OUT',
  IN: 'IN'
} as const satisfies Record<string, HeadDirection>

const DESCRIPTIONS = {
  CURRENT_DIRECTION: '(next buffer for current direction)',
  QUEUE_HEAD: '(first buffer in queue)',
  QUEUE_TAIL: '(last buffer in queue)'
} as const

const pickBoundaryRequest = (
  list: DiskIORequest[],
  direction: HeadDirection
): DiskIORequest =>
  (direction === DIRECTION.OUT ? list[0] : list[list.length - 1])!

export class LookScheduler extends BaseDiskScheduler {
  public readonly name = SCHEDULER_NAME
  public queue: DiskIORequest[] = []
  public direction: HeadDirection = DIRECTION.OUT

  private trackReadMax: number
  private trackOpsCount = 0
  private lastTrack = NO_TRACK_RECORDED

  constructor(config: SystemConfig, trackReadMax = DEFAULT_TRACK_READ_MAX) {
    super(config)
    this.trackReadMax = config.track_read_max ?? trackReadMax
  }

  public schedule(req: DiskIORequest): void {
    this.queue.push(req)
    this.queue.sort((a, b) => a.sector - b.sector)
  }

  public next(currentTrack: number): DiskMoveDecision | null {
    if (this.queue.length === 0) return null

    const workingSet = this.resolveWorkingSet()
    const matchingInDirection = workingSet.filter((r) =>
      this.direction === DIRECTION.OUT
        ? r.track >= currentTrack
        : r.track <= currentTrack
    )

    let nextReq: DiskIORequest
    let description: string
    let seekTime: number

    if (matchingInDirection.length > 0) {
      nextReq = pickBoundaryRequest(matchingInDirection, this.direction)
      description = DESCRIPTIONS.CURRENT_DIRECTION

      const move = this.evaluateMove(currentTrack, nextReq.track)
      this.logMoveDecision(currentTrack, nextReq, description, move)
      seekTime = move.bestTime
    } else {
      this.direction =
        this.direction === DIRECTION.OUT ? DIRECTION.IN : DIRECTION.OUT
      nextReq = pickBoundaryRequest(workingSet, this.direction)

      const headReq = workingSet[0]!
      const tailReq = workingSet[workingSet.length - 1]!

      const moveHead = this.evaluateMove(currentTrack, headReq.track)
      this.logMoveDecision(
        currentTrack,
        headReq,
        DESCRIPTIONS.QUEUE_HEAD,
        moveHead
      )

      const moveTail = this.evaluateMove(currentTrack, tailReq.track)
      this.logMoveDecision(
        currentTrack,
        tailReq,
        DESCRIPTIONS.QUEUE_TAIL,
        moveTail
      )

      const isHeadingIn = this.direction === DIRECTION.IN
      description = isHeadingIn
        ? DESCRIPTIONS.QUEUE_HEAD
        : DESCRIPTIONS.QUEUE_TAIL
      seekTime = isHeadingIn ? moveHead.bestTime : moveTail.bestTime
    }

    this.queue.splice(this.queue.indexOf(nextReq), 1)
    this.activeBuffer = nextReq
    this.printState()

    return {
      request: nextReq,
      seekTime,
      description
    }
  }

  private resolveWorkingSet(): DiskIORequest[] {
    const isTrackBlocked = this.trackOpsCount >= this.trackReadMax
    if (!isTrackBlocked) return this.queue

    const skippedReq = this.queue.find((r) => r.track === this.lastTrack)
    if (skippedReq) {
      console.log(
        `DRIVER: Too many I/O requests for one track, skip buffer (${skippedReq.track}:${skippedReq.sector})`
      )
    }

    const unblocked = this.queue.filter((req) => req.track !== this.lastTrack)

    if (unblocked.length > 0) {
      return unblocked
    } else {
      return this.queue
    }
  }

  public complete(req: DiskIORequest): void {
    if (req.track === this.lastTrack) {
      this.trackOpsCount++
    } else {
      this.lastTrack = req.track
      this.trackOpsCount = 1
    }
    this.activeBuffer = null
  }

  public hasWork() {
    return Boolean(this.queue.length || this.activeBuffer)
  }

  public printState() {
    console.log(
      `DRIVER: Device strategy LOOK (track_read_max ${this.trackReadMax}):`
    )
    console.log(`    Direction ${this.direction}`)
    if (this.activeBuffer) {
      console.log(
        `    Active buffer (${this.activeBuffer.track}:${this.activeBuffer.sector})`
      )
    }
    console.log(`    Schedule queue [${formatBuffers(this.queue)}]`)
  }
}
