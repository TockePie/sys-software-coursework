import { CpuCore } from '../hardware/cpu-core.js'
import { DiskController } from '../hardware/disk-controller.js'
import type { DiskScheduler } from '../hardware/disk/scheduler.js'
import { SystemClock } from '../hardware/system-clock.js'
import type { SystemConfig } from '../types/index.js'
import { formatUs } from '../utils/format-us.js'
import { Reporter } from '../utils/reporter.js'
import { TwoSegmentLRUCache } from './cache/two-segment-lru-cache.js'
import { IOManager } from './io-manager.js'
import { ProcessManager } from './process-manager.js'
import type { Process } from './process.js'

export class Simulator {
  private clock: SystemClock
  private cache: TwoSegmentLRUCache
  private processManager: ProcessManager
  private diskController: DiskController
  private ioManager: IOManager
  private cpu: CpuCore

  constructor(
    private config: SystemConfig,
    diskScheduler: DiskScheduler
  ) {
    this.clock = new SystemClock()
    this.cache = new TwoSegmentLRUCache(config.buffers_num, config.list2_n)
    this.processManager = new ProcessManager(config.quantum_time)

    this.diskController = new DiskController(diskScheduler, config, this.clock)
    this.ioManager = new IOManager(
      this.cache,
      this.diskController,
      this.processManager,
      config
    )
    this.cpu = new CpuCore(
      this.clock,
      config,
      this.processManager,
      this.diskController,
      this.ioManager
    )
  }

  public addProcess(p: Process): void {
    this.processManager.addProcess(p)
  }

  public run(): void {
    Reporter.printHeader(
      this.config,
      this.diskController.scheduler.name,
      this.processManager.allProcesses
    )
    this.processManager.switchToNextProcess()

    // Основний цикл симуляції: відділяє логіку "Що робити далі?" від конкретних імплементацій
    while (
      this.processManager.hasUnfinishedProcesses() ||
      this.diskController.hasPendingWork()
    ) {
      console.log(`SCHEDULER: ${formatUs(this.clock.time)} (NEXT ITERATION)`)

      if (this.diskController.isInterruptPending()) {
        this.handleDiskInterrupt()
        continue
      }

      if (!this.processManager.currentProcess) {
        if (this.processManager.isRunQEmpty) {
          if (!this.diskController.hasPendingWork()) break

          console.log(`SCHEDULER: RunQ is empty\n`)
          console.log(
            `SCHEDULER: ${formatUs(this.clock.time)} (NEXT ITERATION)`
          )

          const waitTime = this.diskController.busyUntil - this.clock.time
          console.log(
            `SCHEDULER: Scheduler has nothing to do for ${formatUs(waitTime)} \n`
          )

          this.clock.setTime(this.diskController.busyUntil)
          continue
        }

        this.processManager.switchToNextProcess()
        console.log(
          `SCHEDULER: Switch context to process \`${this.processManager.currentProcess!.id}\`\n`
        )
        continue
      }

      this.cpu.stepProcess(this.processManager.currentProcess)
    }

    Reporter.printShutdown(this.clock.time, this.cache)
  }

  private handleDiskInterrupt(): void {
    console.log(`SCHEDULER: Disk interrupt handler was invoked`)
    console.log(`DRIVER: Interrupt from disk`)

    const req = this.diskController.completeActiveRequest()
    const finishHandlerTime = this.clock.time + this.config.disk_intr_time

    if (this.diskController.scheduler.hasWork()) {
      this.diskController.dispatchNext(finishHandlerTime)
    } else {
      this.diskController.scheduler.printState()
      console.log(`DRIVER: Device strategy has nothing to do`)
      this.diskController.busyUntil = -1
    }

    if (req) {
      this.ioManager.onDiskInterrupt(req)
    }

    this.clock.setTime(finishHandlerTime)
    console.log(
      `... worked for ${this.config.disk_intr_time} us in disk interrupt handler\n`
    )
  }
}
