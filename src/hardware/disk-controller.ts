import type { DiskIORequest } from '../types/disk-io-request.js'
import type { SystemConfig } from '../types/system-config.js'
import { formatUs } from '../utils/format-us.js'
import type { DiskScheduler } from './disk/scheduler.js'
import type { SystemClock } from './system-clock.js'

export class DiskController {
  public currentTrack = 0
  public busyUntil = -1
  public activeRequest: DiskIORequest | null = null
  public pendingWriteBackTarget: { sector: number; processId: string } | null =
    null

  constructor(
    public readonly scheduler: DiskScheduler,
    private config: SystemConfig,
    private clock: SystemClock
  ) {}

  public hasPendingWork(): boolean {
    return this.scheduler.hasWork() || this.busyUntil !== -1
  }

  public isInterruptPending(): boolean {
    return this.busyUntil !== -1 && this.busyUntil <= this.clock.time
  }

  public schedule(req: DiskIORequest): void {
    console.log(
      `DRIVER: Buffer (${req.track}:${req.sector}) scheduled for I/O (${req.type})`
    )
    this.scheduler.schedule(req)

    if (this.busyUntil === -1) {
      this.dispatchNext(this.clock.time)
    } else {
      this.scheduler.printState()
    }
  }

  public dispatchNext(startTime: number): void {
    const decision = this.scheduler.next(this.currentTrack)
    if (!decision) return

    this.activeRequest = decision.request
    // @ts-ignore
    const opDuration = this.scheduler.calculateTotalOperationTime(
      decision.seekTime
    )
    this.currentTrack = decision.request.track
    this.busyUntil = startTime + opDuration

    console.log(
      `SCHEDULER: Next interrupt from disk will be at ${formatUs(this.busyUntil)}`
    )
  }

  public completeActiveRequest(): DiskIORequest | null {
    if (!this.activeRequest) return null

    const req = this.activeRequest
    console.log(
      `DRIVER: Completed I/O (${req.type}) for buffer (${req.track}:${req.sector})`
    )
    this.scheduler.complete(req)
    this.activeRequest = null
    return req
  }
}
