import { TwoSegmentLRUCache } from "../cache/lru-two-segment.js";
import type { DiskScheduler } from "../disk/scheduler.js";
import type { DiskIORequest, SystemConfig } from "../types/index.js";
import { formatUs } from "../types/index.js";
import { Process } from "./process.js";

export class Simulator {
  private config: SystemConfig;
  private cache: TwoSegmentLRUCache;
  private diskScheduler: DiskScheduler;

  private currentTime = 0;
  private runQ: Process[] = [];
  private allProcesses: Process[] = [];
  private currentProcess: Process | null = null;

  private currentTrack = 0;
  private diskBusyUntil = -1;
  private activeDiskRequest: DiskIORequest | null = null;
  private pendingWriteBackTarget: { sector: number; processId: string } | null =
    null;

  constructor(config: SystemConfig, diskScheduler: DiskScheduler) {
    this.config = config;
    this.diskScheduler = diskScheduler;
    this.cache = new TwoSegmentLRUCache(config.buffers_num, config.list2_n);
  }

  public addProcess(p: Process): void {
    this.allProcesses.push(p);
    this.runQ.push(p);
  }

  public run(): void {
    this.printHeader();

    if (this.runQ.length > 0) {
      this.currentProcess = this.runQ.shift()!;
      this.currentProcess.remainingQuantum = this.config.quantum_time;
    }

    while (
      this.hasUnfinishedProcesses() ||
      this.diskScheduler.hasWork() ||
      this.diskBusyUntil !== -1
    ) {
      console.log(`SCHEDULER: ${formatUs(this.currentTime)} (NEXT ITERATION)`);

      // 1. Апаратне переривання від диска
      if (this.diskBusyUntil !== -1 && this.diskBusyUntil <= this.currentTime) {
        this.handleDiskInterrupt();
        continue;
      }

      // 2. Якщо черга порожня
      if (!this.currentProcess && this.runQ.length === 0) {
        console.log(`SCHEDULER: RunQ is empty\n`);
        if (this.diskBusyUntil !== -1) {
          console.log(
            `SCHEDULER: ${formatUs(this.currentTime)} (NEXT ITERATION)`,
          );
          const waitTime = this.diskBusyUntil - this.currentTime;
          console.log(
            `SCHEDULER: Scheduler has nothing to do for ${formatUs(waitTime)} \n`,
          );
          this.currentTime = this.diskBusyUntil;
          continue;
        } else {
          break;
        }
      }

      // 3. Планування CPU (перемикання контексту)
      if (!this.currentProcess) {
        this.currentProcess = this.runQ.shift()!;
        this.currentProcess.remainingQuantum = this.config.quantum_time;
        console.log(
          `SCHEDULER: Switch context to process \`${this.currentProcess.id}\`\n`,
        );
        continue;
      }

      // 4. Крок виконання дії процесу
      this.stepProcess(this.currentProcess);
    }

    this.printShutdown();
  }

  private stepProcess(proc: Process): void {
    const op = proc.currentOp;

    if (proc.subStep === "PRE_WRITE") {
      console.log(`SCHEDULER: User mode for process \`${proc.id}\``);
      if (proc.remainingActionTime === 0) {
        proc.remainingActionTime = this.config.before_writing_time;
      }
      this.executeUserMode(proc, () => {
        proc.subStep = "SYSCALL";
      });
      return;
    }

    if (proc.subStep === "SYSCALL") {
      if (!op) return;

      if (!proc.syscallCostPaid) {
        console.log(`SCHEDULER: User mode for process \`${proc.id}\``);
        console.log(
          `SCHEDULER: Process \`${proc.id}\` invoked ${op.type === "r" ? "read()" : "write()"} for sector ${op.sector}`,
        );
        console.log(
          `SCHEDULER: Kernel mode (syscall) for process \`${proc.id}\``,
        );
        proc.remainingActionTime =
          op.type === "r"
            ? this.config.syscall_read_time
            : this.config.syscall_write_time;
      } else {
        console.log(
          `SCHEDULER: Kernel mode (syscall) for process \`${proc.id}\``,
        );
        proc.remainingActionTime = 0;
      }

      this.executeSyscall(proc, () => {
        this.handleSyscallLookup(proc, op);
      });
      return;
    }

    if (proc.subStep === "POST_READ") {
      console.log(`SCHEDULER: User mode for process \`${proc.id}\``);
      if (proc.remainingActionTime === 0) {
        proc.remainingActionTime = this.config.after_reading_time;
      }
      this.executeUserMode(proc, () => {
        console.log(`SCHEDULER: Process \`${proc.id}\` exited\n`);
        proc.subStep = "DONE";
        proc.state = "EXITED";
        this.currentProcess = null;
      });
      return;
    }
  }

  private executeSyscall(proc: Process, onComplete: () => void): void {
    const needed = proc.remainingActionTime;

    if (
      needed > 0 &&
      this.diskBusyUntil !== -1 &&
      this.diskBusyUntil < this.currentTime + needed
    ) {
      const worked = this.diskBusyUntil - this.currentTime;
      console.log(`... worked for ${formatUs(worked)} in system call\n`);
      this.currentTime = this.diskBusyUntil;
      proc.remainingActionTime -= worked;
      proc.remainingQuantum -= worked;
      return;
    }

    this.currentTime += needed;
    proc.remainingQuantum -= needed;
    console.log(
      `... worked for ${formatUs(needed)} in system call, request buffer cache`,
    );
    proc.remainingActionTime = 0;
    proc.syscallCostPaid = true;
    onComplete();
  }

  private executeUserMode(proc: Process, onComplete: () => void): void {
    const timeSlice = Math.min(proc.remainingActionTime, proc.remainingQuantum);

    // Якщо час диска закінчується раніше, ніж дія процесу — витискаємо процес!
    if (
      this.diskBusyUntil !== -1 &&
      this.diskBusyUntil < this.currentTime + timeSlice
    ) {
      const worked = this.diskBusyUntil - this.currentTime;
      console.log(`... worked for ${formatUs(worked)} in user mode\n`);
      this.currentTime = this.diskBusyUntil;
      proc.remainingActionTime -= worked;
      proc.remainingQuantum -= worked;
      return;
    }

    this.currentTime += timeSlice;
    proc.remainingActionTime -= timeSlice;
    proc.remainingQuantum -= timeSlice;

    if (proc.remainingActionTime === 0) {
      console.log(
        `... worked for ${formatUs(timeSlice)} in user mode (completed)`,
      );
      onComplete();
    } else {
      console.log(`... worked for ${formatUs(timeSlice)} in user mode\n`);
      this.runQ.push(proc);
      this.currentProcess = null;
    }
  }

  private handleSyscallLookup(
    proc: Process,
    op: { type: "r" | "w"; sector: number },
  ): void {
    const isReturningFromDisk = proc.isResumingFromIO;
    const found = this.cache.find(op.sector, !isReturningFromDisk);
    proc.isResumingFromIO = false;

    if (found) {
      console.log(
        `CACHE: Buffer (${found.track}:${found.sector}) found in cache`,
      );
      this.cache.printState();
      console.log();

      if (op.type === "w") {
        found.isDirty = true;
        console.log(
          `SCHEDULER: Process \`${proc.id}\` modified buffer (${found.track}:${found.sector})\n`,
        );
      }

      proc.state = "READY";
      if (op.type === "r") {
        proc.subStep = "POST_READ";
      } else {
        proc.advanceToNextOp();
      }
      return;
    }

    console.log(`CACHE: Buffer for sector ${op.sector} not found in cache`);

    if (this.activeDiskRequest && this.activeDiskRequest.sector === op.sector) {
      console.log(`SCHEDULER: But this buffer is scheduled for I/O (READ)`);
      this.activeDiskRequest.waitingProcesses.push(proc.id);
      proc.state = "BLOCKED_IO";
      console.log(`SCHEDULER: Block process \`${proc.id}\``);
      this.currentProcess = null;
      return;
    }

    const evicted = this.cache.evict();
    if (evicted) {
      console.log(
        `CACHE: Buffer (${evicted.track}:${evicted.sector}) removed from cache`,
      );
      this.cache.printState();
      if (evicted.isDirty) {
        console.log(`SCHEDULER: This buffer was modified, will write it`);
        this.pendingWriteBackTarget = { sector: op.sector, processId: proc.id };
        this.scheduleDiskRequest({
          track: evicted.track,
          sector: evicted.sector,
          type: "WRITE",
          triggerProcess: proc.id,
          waitingProcesses: [proc.id],
        });
        proc.state = "BLOCKED_IO";
        console.log(`SCHEDULER: Block process \`${proc.id}\``);
        this.currentProcess = null;
        return;
      } else {
        console.log(`SCHEDULER: This buffer was not modified, will reuse it`);
      }
    } else {
      console.log(`CACHE: Get free buffer`);
    }

    const track = Math.floor(op.sector / this.config.sectors_per_track);
    this.scheduleDiskRequest({
      track,
      sector: op.sector,
      type: "READ",
      triggerProcess: proc.id,
      waitingProcesses: [proc.id],
    });
    proc.state = "BLOCKED_IO";
    console.log(`SCHEDULER: Block process \`${proc.id}\``);
    this.currentProcess = null;
  }

  private scheduleDiskRequest(req: DiskIORequest): void {
    console.log(
      `DRIVER: Buffer (${req.track}:${req.sector}) scheduled for I/O (${req.type})`,
    );
    this.diskScheduler.schedule(req);

    if (this.diskBusyUntil === -1) {
      this.dispatchNextDiskIO(this.currentTime);
    } else {
      this.diskScheduler.printState();
    }
  }

  private dispatchNextDiskIO(startTime: number): void {
    const decision = this.diskScheduler.next(this.currentTrack);
    if (!decision) return;

    this.activeDiskRequest = decision.request;
    this.diskScheduler.printState();

    const opDuration = (this.diskScheduler as any).calculateTotalOperationTime(
      decision.seekTime,
    );
    this.currentTrack = decision.request.track;
    this.diskBusyUntil = startTime + opDuration;
    console.log(
      `SCHEDULER: Next interrupt from disk will be at ${formatUs(this.diskBusyUntil)}`,
    );
  }

  private handleDiskInterrupt(): void {
    console.log(`SCHEDULER: Disk interrupt handler was invoked`);
    console.log(`DRIVER: Interrupt from disk`);

    const req = this.activeDiskRequest!;
    console.log(
      `DRIVER: Completed I/O (${req.type}) for buffer (${req.track}:${req.sector})`,
    );
    this.diskScheduler.complete(req);
    this.activeDiskRequest = null;

    if (req.type === "WRITE" && this.pendingWriteBackTarget) {
      const target = this.pendingWriteBackTarget;
      this.pendingWriteBackTarget = null;
      const trk = Math.floor(target.sector / this.config.sectors_per_track);
      this.scheduleDiskRequest({
        track: trk,
        sector: target.sector,
        type: "READ",
        triggerProcess: target.processId,
        waitingProcesses: [target.processId],
      });
    } else {
      req.waitingProcesses.forEach((pid, index) => {
        console.log(`SCHEDULER: Wake up process \`${pid}\``);
        const p = this.allProcesses.find((x) => x.id === pid);
        if (p) {
          p.isResumingFromIO = index === 0;
          p.state = "READY";
          this.runQ.push(p);
        }
      });
      this.cache.add(req.track, req.sector, false);
      console.log(`CACHE: Buffer (${req.track}:${req.sector}) added to cache`);
      this.cache.printState();
    }

    // Час обробника переривання завершиться через 50 us
    const finishHandlerTime = this.currentTime + this.config.disk_intr_time;

    // Плануємо наступне I/O, яке стартує рівно о finishHandlerTime (4'216 us)
    if (this.diskScheduler.hasWork()) {
      this.dispatchNextDiskIO(finishHandlerTime);
    } else {
      this.diskScheduler.printState();
      console.log(`DRIVER: Device strategy has nothing to do`);
      this.diskBusyUntil = -1;
    }

    this.currentTime = finishHandlerTime;
    console.log(
      `... worked for ${this.config.disk_intr_time} us in disk interrupt handler\n`,
    );
  }

  private hasUnfinishedProcesses(): boolean {
    return this.allProcesses.some((p) => !p.isCompleted());
  }

  private printHeader(): void {
    const schedName =
      this.diskScheduler.name === "LOOK"
        ? `LOOK (track_read_max ${this.config.track_read_max ?? 1})`
        : this.diskScheduler.name;

    console.log(`Buffer cache LRU (list2_n ${this.config.list2_n})`);
    console.log(`Device strategy ${schedName}\n`);

    for (const p of this.allProcesses) {
      console.log(`SCHEDULER: Process \`${p.id}\` was added`);
      const opsStr = p.ops.map((o) => `{'${o.type}',${o.sector}}`).join(", ");
      console.log(`    {${opsStr}, }\n`);
    }

    console.log(`Settings:`);
    console.log(`    syscall_read_time   ${this.config.syscall_read_time}`);
    console.log(`    syscall_write_time  ${this.config.syscall_write_time}`);
    console.log(`    disk_intr_time      ${this.config.disk_intr_time}`);
    console.log(
      `    quantum_time        ${this.formatNumber(this.config.quantum_time)}`,
    );
    console.log(
      `    before_writing_time ${this.formatNumber(this.config.before_writing_time)}`,
    );
    console.log(
      `    after_reading_time  ${this.formatNumber(this.config.after_reading_time)}\n`,
    );
    console.log(`    buffers_num         ${this.config.buffers_num}\n`);
    console.log(`    tracks_num          ${this.config.tracks_num}`);
    console.log(`    sectors_per_track   ${this.config.sectors_per_track}`);
    console.log(`    track_seek_time     ${this.config.track_seek_time}`);
    console.log(`    rewind_seek_time    ${this.config.rewind_seek_time}\n`);
    console.log(
      `    rotation_delay_time ${this.formatNumber(this.config.rotation_delay_time)}`,
    );
    console.log(`    sector_access_time  ${this.config.sector_access_time}\n`);
  }

  private formatNumber(n: number): string {
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, "'");
  }

  private printShutdown(): void {
    console.log(`SCHEDULER: RunQ is empty`);
    console.log(`SCHEDULER: All processes completed`);
    console.log(`SCHEDULER: Flushing buffer cache`);
    [...this.cache.list1, ...this.cache.list2].forEach((b) => {
      console.log(`CACHE: Buffer (${b.track}:${b.sector}) removed from cache`);
    });
    console.log(`\nSCHEDULER: ${formatUs(this.currentTime)} (NEXT ITERATION)`);
    console.log(`SCHEDULER: Scheduler has nothing to do, exit`);
  }
}
