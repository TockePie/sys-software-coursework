import {
  HeadDirection,
  type DiskIORequest,
  type DiskMoveDecision,
  type DiskScheduler,
  type MoveEvaluation,
  type SystemConfig
} from '@/types/index.js'
import { formatUs } from '@/utils/format-us.js'

const DEFAULT_DIRECTION = HeadDirection.OUT
const FIRST_TRACK = 0

const NO_MOVE_EVALUATION: Readonly<MoveEvaluation> = Object.freeze({
  bestTime: 0,
  directTime: 0,
  rewindTime: 0,
  isNoMove: true
})

export abstract class BaseDiskScheduler implements DiskScheduler {
  public abstract readonly name: string
  public activeBuffer: DiskIORequest | null = null
  public direction: HeadDirection = DEFAULT_DIRECTION

  constructor(protected config: SystemConfig) {}

  public abstract schedule(req: DiskIORequest): void
  public abstract next(currentTrack: number): DiskMoveDecision | null
  public abstract complete(req: DiskIORequest): void
  public abstract printState(): void
  public abstract hasWork(): boolean

  protected evaluateMove(fromTrack: number, toTrack: number): MoveEvaluation {
    if (fromTrack === toTrack) {
      return NO_MOVE_EVALUATION
    }

    const { track_seek_time, rewind_seek_time, tracks_num } = this.config
    const lastTrackIndex = tracks_num - 1

    const directDistance = Math.abs(fromTrack - toTrack)
    const directTime = directDistance * track_seek_time

    const rewindOffset = toTrack === FIRST_TRACK ? 0 : lastTrackIndex - toTrack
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
  ): void {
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

  public calculateTotalOperationTime(seekTime: number): number {
    const { rotation_delay_time, sector_access_time } = this.config

    return seekTime + rotation_delay_time + sector_access_time
  }
}
