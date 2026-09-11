import type { DiskIORequest, DiskMoveDecision } from "../types/index.js";
import { BaseDiskScheduler } from "./scheduler.js";

export class FifoScheduler extends BaseDiskScheduler {
  public readonly name = "FIFO";
  public queue: DiskIORequest[] = [];

  public schedule(req: DiskIORequest): void {
    this.queue.push(req);
  }

  public next(currentTrack: number): DiskMoveDecision | null {
    if (this.queue.length === 0) {
      return null;
    }

    const nextReq = this.queue.shift()!;
    this.activeBuffer = nextReq;

    // Друкуємо стан драйвера перед ухваленням рішення
    this.printState();

    const move = this.evaluateMove(currentTrack, nextReq.track);
    this.logMoveDecision(currentTrack, nextReq, "(next buffer in queue)", move);

    return {
      request: nextReq,
      seekTime: move.bestTime,
      description: "(next buffer in queue)",
    };
  }

  public complete(_req: DiskIORequest): void {
    this.activeBuffer = null;
  }

  public hasWork(): boolean {
    return this.queue.length > 0 || this.activeBuffer !== null;
  }

  public printState(): void {
    const fmt = (list: DiskIORequest[]) =>
      list.map((b) => `(${b.track}:${b.sector})`).join(", ") +
      (list.length ? ", " : "");

    console.log(`DRIVER: Device strategy FIFO:`);
    if (this.activeBuffer) {
      console.log(
        `    Active buffer (${this.activeBuffer.track}:${this.activeBuffer.sector})`,
      );
    }
    console.log(`    Schedule queue [${fmt(this.queue)}]`);
  }
}
