import {
  type DiskIORequest,
  type DiskMoveDecision,
  type HeadDirection,
  type SystemConfig,
} from "../types/index.js";
import { formatUs } from "../utils/format-us.js";

export interface DiskScheduler {
  readonly name: string;
  schedule(req: DiskIORequest): void;
  next(currentTrack: number): DiskMoveDecision | null;
  complete(req: DiskIORequest): void;
  printState(): void;
  hasWork(): boolean;
}

export abstract class BaseDiskScheduler implements DiskScheduler {
  public abstract readonly name: string;
  protected config: SystemConfig;
  public activeBuffer: DiskIORequest | null = null;
  public direction: HeadDirection = "OUT";

  constructor(config: SystemConfig) {
    this.config = config;
  }

  public abstract schedule(req: DiskIORequest): void;
  public abstract next(currentTrack: number): DiskMoveDecision | null;
  public abstract complete(req: DiskIORequest): void;
  public abstract printState(): void;
  public abstract hasWork(): boolean;

  protected evaluateMove(
    fromTrack: number,
    toTrack: number,
  ): {
    bestTime: number;
    directTime: number;
    rewindTime: number;
    isNoMove: boolean;
  } {
    if (fromTrack === toTrack) {
      return { bestTime: 0, directTime: 0, rewindTime: 0, isNoMove: true };
    }

    const directTime =
      Math.abs(fromTrack - toTrack) * this.config.track_seek_time;

    // В еталоні:
    // Якщо toTrack == 0 -> rewindTime = 10 us
    // Якщо рух убік OUT -> перехід через дальній край (доріжка 9): 10 + (9 - 3) * 500 = 3010 us
    let rewindTime: number;
    if (toTrack === 0) {
      rewindTime = this.config.rewind_seek_time;
    } else {
      const maxTrack = this.config.tracks_num - 1;
      rewindTime =
        this.config.rewind_seek_time +
        Math.abs(maxTrack - toTrack) * this.config.track_seek_time;
    }

    const bestTime = Math.min(directTime, rewindTime);
    return { bestTime, directTime, rewindTime, isNoMove: false };
  }

  protected logMoveDecision(
    fromTrack: number,
    target: DiskIORequest,
    description: string,
    move: {
      bestTime: number;
      directTime: number;
      rewindTime: number;
      isNoMove: boolean;
    },
  ): void {
    console.log(
      `DRIVER: Best move decision for tracks ${fromTrack} => (${target.track}:${target.sector}) ${description}`,
    );
    if (move.isNoMove) {
      console.log(`    not to move, that is 0 us`);
    } else {
      console.log(
        `    direct move time ${formatUs(move.directTime)}, move time with rewind ${formatUs(move.rewindTime)}`,
      );
    }
  }

  public calculateTotalOperationTime(seekTime: number): number {
    return (
      seekTime +
      this.config.rotation_delay_time +
      this.config.sector_access_time
    );
  }
}
