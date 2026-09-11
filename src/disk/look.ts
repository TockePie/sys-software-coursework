import type {
  DiskIORequest,
  DiskMoveDecision,
  HeadDirection,
} from "../types/index.js";
import { BaseDiskScheduler } from "./scheduler.js";

export class LookScheduler extends BaseDiskScheduler {
  public readonly name = "LOOK";
  public queue: DiskIORequest[] = [];
  public direction: HeadDirection = "OUT";

  private trackReadMax: number;
  private trackOpsCount = 0;
  private lastTrack = -1;

  constructor(
    config: import("../types/index.js").SystemConfig,
    trackReadMax = 1,
  ) {
    super(config);
    this.trackReadMax = config.track_read_max ?? trackReadMax;
  }

  public schedule(req: DiskIORequest): void {
    this.queue.push(req);
    this.queue.sort((a, b) => a.sector - b.sector);
  }

  public next(currentTrack: number): DiskMoveDecision | null {
    if (this.queue.length === 0) {
      return null;
    }

    const skippedReq = this.queue.find(
      (r) =>
        r.track === this.lastTrack && this.trackOpsCount >= this.trackReadMax,
    );
    if (skippedReq) {
      console.log(
        `DRIVER: Too many I/O requests for one track, skip buffer (${skippedReq.track}:${skippedReq.sector})`,
      );
    }

    const allowed = this.queue.filter((req) => {
      if (
        req.track === this.lastTrack &&
        this.trackOpsCount >= this.trackReadMax
      ) {
        return false;
      }
      return true;
    });

    const workingSet = allowed.length > 0 ? allowed : this.queue;

    let eligible = workingSet.filter((r) =>
      this.direction === "OUT"
        ? r.track >= currentTrack
        : r.track <= currentTrack,
    );

    let nextReq: DiskIORequest;
    let description: string;

    if (eligible.length > 0) {
      nextReq =
        this.direction === "OUT" ? eligible[0] : eligible[eligible.length - 1];
      description = "(next buffer for current direction)";

      const idx = this.queue.indexOf(nextReq);
      this.queue.splice(idx, 1);
      this.activeBuffer = nextReq;

      const move = this.evaluateMove(currentTrack, nextReq.track);
      this.logMoveDecision(currentTrack, nextReq, description, move);

      // ВИВЕДЕННЯ СТАНУ ПІСЛЯ РІШЕННЯ
      this.printState();

      return {
        request: nextReq,
        seekTime: move.bestTime,
        description,
      };
    } else {
      this.direction = this.direction === "OUT" ? "IN" : "OUT";
      eligible = workingSet;
      nextReq =
        this.direction === "OUT" ? eligible[0] : eligible[eligible.length - 1];
      description =
        this.direction === "IN"
          ? "(first buffer in queue)"
          : "(last buffer in queue)";

      const moveFirst = this.evaluateMove(currentTrack, workingSet[0].track);
      this.logMoveDecision(
        currentTrack,
        workingSet[0],
        "(first buffer in queue)",
        moveFirst,
      );
      const moveLast = this.evaluateMove(
        currentTrack,
        workingSet[workingSet.length - 1].track,
      );
      this.logMoveDecision(
        currentTrack,
        workingSet[workingSet.length - 1],
        "(last buffer in queue)",
        moveLast,
      );

      const idx = this.queue.indexOf(nextReq);
      this.queue.splice(idx, 1);
      this.activeBuffer = nextReq;

      // ВИВЕДЕННЯ СТАНУ ПІСЛЯ РІШЕННЯ ТА ЗМІНИ НАПРЯМКУ
      this.printState();

      return {
        request: nextReq,
        seekTime:
          this.direction === "IN" ? moveFirst.bestTime : moveLast.bestTime,
        description,
      };
    }
  }

  public complete(req: DiskIORequest): void {
    if (req.track === this.lastTrack) {
      this.trackOpsCount++;
    } else {
      this.lastTrack = req.track;
      this.trackOpsCount = 1;
    }
    this.activeBuffer = null;
  }

  public hasWork(): boolean {
    return this.queue.length > 0 || this.activeBuffer !== null;
  }

  public printState(): void {
    const fmt = (list: DiskIORequest[]) =>
      list.map((b) => `(${b.track}:${b.sector})`).join(", ") +
      (list.length ? ", " : "");

    console.log(
      `DRIVER: Device strategy LOOK (track_read_max ${this.trackReadMax}):`,
    );
    console.log(`    Direction ${this.direction}`);
    if (this.activeBuffer) {
      console.log(
        `    Active buffer (${this.activeBuffer.track}:${this.activeBuffer.sector})`,
      );
    }
    console.log(`    Schedule queue [${fmt(this.queue)}]`);
  }
}
