import type { DiskIORequest } from '../../types/disk-io-request.js'
import type { DiskMoveDecision } from '../../types/disk-move-decision.js'
import type { HeadDirection } from '../../types/head-direction.js'
import type { SystemConfig } from '../../types/system-config.js'
import { BaseDiskScheduler } from './scheduler.js'
import { formatBuffers } from './utils/format-buffers.js'

export class LookScheduler extends BaseDiskScheduler {
  public readonly name = 'LOOK'
  public queue: DiskIORequest[] = []
  public direction: HeadDirection = 'OUT'

  private trackReadMax: number
  private trackOpsCount = 0
  private lastTrack = -1

  constructor(config: SystemConfig, trackReadMax = 1) {
    super(config)
    this.trackReadMax = config.track_read_max ?? trackReadMax
  }

  public schedule(req: DiskIORequest) {
    this.queue.push(req)
    this.queue.sort((a, b) => a.sector - b.sector)
  }

  public next(currentTrack: number): DiskMoveDecision | null {
    if (!this.queue.length) return null

    const isTrackBlocked = this.trackOpsCount >= this.trackReadMax
    const skippedReq = isTrackBlocked
      ? this.queue.find((r) => r.track === this.lastTrack)
      : undefined

    if (skippedReq) {
      console.log(
        `DRIVER: Too many I/O requests for one track, skip buffer (${skippedReq.track}:${skippedReq.sector})`
      )
    }

    const allowed = isTrackBlocked
      ? this.queue.filter((req) => req.track !== this.lastTrack)
      : this.queue

    const workingSet = allowed.length ? allowed : this.queue

    let eligible = workingSet.filter((r) =>
      this.direction === 'OUT'
        ? r.track >= currentTrack
        : r.track <= currentTrack
    )

    let nextReq: DiskIORequest
    let description: string
    let seekTime: number

    if (eligible.length) {
      nextReq = (
        this.direction === 'OUT' ? eligible[0] : eligible[eligible.length - 1]
      )!
      description = '(next buffer for current direction)'

      const move = this.evaluateMove(currentTrack, nextReq.track)
      this.logMoveDecision(currentTrack, nextReq, description, move)
      seekTime = move.bestTime
    } else {
      this.direction = this.direction === 'OUT' ? 'IN' : 'OUT'
      eligible = workingSet
      nextReq = (
        this.direction === 'OUT' ? eligible[0] : eligible[eligible.length - 1]
      )!
      description =
        this.direction === 'IN'
          ? '(first buffer in queue)'
          : '(last buffer in queue)'

      const firstReq = workingSet[0]!
      const lastReq = workingSet[workingSet.length - 1]!

      const moveFirst = this.evaluateMove(currentTrack, firstReq.track)
      this.logMoveDecision(
        currentTrack,
        firstReq,
        '(first buffer in queue)',
        moveFirst
      )

      const moveLast = this.evaluateMove(currentTrack, lastReq.track)
      this.logMoveDecision(
        currentTrack,
        lastReq,
        '(last buffer in queue)',
        moveLast
      )

      seekTime =
        this.direction === 'IN' ? moveFirst.bestTime : moveLast.bestTime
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

  public complete(req: DiskIORequest) {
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
