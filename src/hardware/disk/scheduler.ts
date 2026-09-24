import {
  type DiskIORequest,
  type DiskMoveDecision,
  type HeadDirection,
  type SystemConfig
} from '../../types/index.js'
import { formatUs } from '../../utils/format-us.js'

export interface DiskScheduler {
  readonly name: string
  schedule(req: DiskIORequest): void
  next(currentTrack: number): DiskMoveDecision | null
  complete(req: DiskIORequest): void
  printState(): void
  hasWork(): boolean
}

export type MoveEvaluation = {
  bestTime: number
  directTime: number
  rewindTime: number
  isNoMove: boolean
}

export abstract class BaseDiskScheduler implements DiskScheduler {
  public abstract readonly name: string
  public activeBuffer: DiskIORequest | null = null
  public direction: HeadDirection = 'OUT'

  constructor(protected config: SystemConfig) {}

  public abstract schedule(req: DiskIORequest): void
  public abstract next(currentTrack: number): DiskMoveDecision | null
  public abstract complete(req: DiskIORequest): void
  public abstract printState(): void
  public abstract hasWork(): boolean

  protected evaluateMove(fromTrack: number, toTrack: number): MoveEvaluation {
    if (fromTrack === toTrack) {
      return { bestTime: 0, directTime: 0, rewindTime: 0, isNoMove: true }
    }

    const { track_seek_time, rewind_seek_time, tracks_num } = this.config
    const directTime = Math.abs(fromTrack - toTrack) * track_seek_time
    const rewindOffset = toTrack === 0 ? 0 : tracks_num - 1 - toTrack
    const rewindTime = rewind_seek_time + rewindOffset * track_seek_time

    return {
      bestTime: Math.min(directTime, rewindTime),
      directTime,
      rewindTime,
      isNoMove: false
    }
  }

  protected logMoveDecision(
    fromTrack: number,
    target: DiskIORequest,
    description: string,
    move: MoveEvaluation
  ) {
    console.log(
      `DRIVER: Best move decision for tracks ${fromTrack} => (${target.track}:${target.sector}) ${description}`
    )
    if (move.isNoMove) {
      console.log(`    not to move, that is 0 us`)
    } else {
      console.log(
        `    direct move time ${formatUs(move.directTime)}, move time with rewind ${formatUs(move.rewindTime)}`
      )
    }
  }

  public calculateTotalOperationTime(seekTime: number) {
    return (
      seekTime +
      this.config.rotation_delay_time +
      this.config.sector_access_time
    )
  }
}
