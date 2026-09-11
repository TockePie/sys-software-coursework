import type {
  DiskIORequest,
  DiskMoveDecision,
  HeadDirection,
} from "../types/index.js";
import { BaseDiskScheduler } from "./scheduler.js";

export class FlookScheduler extends BaseDiskScheduler {
  public readonly name = "FLOOK";
  // Черга 1 — активна черга запитів
  public queue1: DiskIORequest[] = [];
  // Черга 2 — відкладена (заморожена) черга для нових надходжень
  public queue2: DiskIORequest[] = [];
  public direction: HeadDirection = "OUT";

  public schedule(req: DiskIORequest): void {
    // Якщо диск повністю вільний і черги порожні — запит іде в queue1, інакше у queue2
    if (!this.activeBuffer && this.queue1.length === 0) {
      this.queue1.push(req);
      this.queue1.sort((a, b) => a.sector - b.sector);
    } else {
      this.queue2.push(req);
      this.queue2.sort((a, b) => a.sector - b.sector);
    }
  }

  public next(currentTrack: number): DiskMoveDecision | null {
    // Якщо черга 1 спорожніла — перекидаємо запити з черги 2 у чергу 1
    if (this.queue1.length === 0 && this.queue2.length > 0) {
      this.queue1 = this.queue2;
      this.queue2 = [];
    }

    if (this.queue1.length === 0) {
      return null;
    }

    // Черга 1 завжди обробляється як LOOK у вибраному напрямку
    let eligible = this.queue1.filter((r) =>
      this.direction === "OUT"
        ? r.track >= currentTrack
        : r.track <= currentTrack,
    );

    let nextReq: DiskIORequest;
    let description: string;

    if (eligible.length > 0) {
      nextReq =
        this.direction === "OUT" ? eligible[0] : eligible[eligible.length - 1];
      description = `(next buffer for ${this.direction} direction)`;
    } else {
      // Зміна напрямку
      this.direction = this.direction === "OUT" ? "IN" : "OUT";
      eligible = this.queue1;
      nextReq =
        this.direction === "OUT" ? eligible[0] : eligible[eligible.length - 1];
      description = `(next buffer for ${this.direction} direction)`;
    }

    const idx = this.queue1.indexOf(nextReq);
    this.queue1.splice(idx, 1);
    this.activeBuffer = nextReq;

    const move = this.evaluateMove(currentTrack, nextReq.track);
    this.logMoveDecision(currentTrack, nextReq, description, move);

    return {
      request: nextReq,
      seekTime: move.bestTime,
      description,
    };
  }

  public complete(_req: DiskIORequest): void {
    this.activeBuffer = null;
  }

  public hasWork(): boolean {
    return (
      this.queue1.length > 0 ||
      this.queue2.length > 0 ||
      this.activeBuffer !== null
    );
  }

  public printState(): void {
    const fmt = (list: DiskIORequest[]) =>
      list.map((b) => `(${b.track}:${b.sector})`).join(", ") +
      (list.length ? ", " : "");

    console.log(`DRIVER: Device strategy FLOOK:`);
    if (this.activeBuffer) {
      console.log(
        `    Active buffer (${this.activeBuffer.track}:${this.activeBuffer.sector})`,
      );
    }
    console.log(`    Schedule queue 1 [${fmt(this.queue1)}]`);
    console.log(`    Schedule queue 2 [${fmt(this.queue2)}]`);
  }
}
