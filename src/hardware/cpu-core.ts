import type { IOManager } from '@/kernel/io-manager.js'
import type { ProcessManager } from '@/kernel/process-manager.js'
import {
  ProcessSubStep,
  type IProcess,
  type SystemConfig
} from '@/types/index.js'
import { formatUs } from '@/utils/format-us.js'

import type { DiskController } from './disk-controller.js'
import type { SystemClock } from './system-clock.js'

export class CpuCore {
  constructor(
    private clock: SystemClock,
    private config: SystemConfig,
    private processManager: ProcessManager,
    private diskController: DiskController,
    private ioManager: IOManager
  ) {}

  public stepProcess(proc: IProcess): void {
    const op = proc.currentOp

    switch (proc.subStep) {
      case ProcessSubStep.PRE_WRITE: {
        console.log(`SCHEDULER: User mode for process \`${proc.id}\``)
        if (proc.remainingActionTime === 0) {
          proc.remainingActionTime = this.config.before_writing_time
        }
        this.executeUserMode(proc, () => {
          proc.subStep = ProcessSubStep.SYSCALL
        })
        break
      }

      case ProcessSubStep.SYSCALL: {
        if (!op) return

        if (!proc.syscallCostPaid) {
          console.log(`SCHEDULER: User mode for process \`${proc.id}\``)
          console.log(
            `SCHEDULER: Process \`${proc.id}\` invoked ${op.type === 'r' ? 'read()' : 'write()'} for sector${op.sector}`
          )
          console.log(
            `SCHEDULER: Kernel mode (syscall) for process \`${proc.id}\``
          )
          proc.remainingActionTime =
            op.type === 'r'
              ? this.config.syscall_read_time
              : this.config.syscall_write_time
        } else {
          console.log(
            `SCHEDULER: Kernel mode (syscall) for process \`${proc.id}\``
          )
          proc.remainingActionTime = 0
        }

        this.executeSyscall(proc, () => {
          this.ioManager.handleSyscallLookup(proc, op)
        })
        break
      }

      case ProcessSubStep.POST_READ: {
        console.log(`SCHEDULER: User mode for process \`${proc.id}\``)
        if (proc.remainingActionTime === 0) {
          proc.remainingActionTime = this.config.after_reading_time
        }
        this.executeUserMode(proc, () => {
          console.log(`SCHEDULER: Process \`${proc.id}\` exited\n`)
          this.processManager.completeCurrentProcess()
        })
        break
      }
    }
  }

  private executeSyscall(proc: IProcess, onComplete: () => void): void {
    const needed = proc.remainingActionTime
    const busyUntil = this.diskController.busyUntil

    if (
      needed > 0 &&
      busyUntil !== -1 &&
      busyUntil < this.clock.time + needed
    ) {
      const worked = busyUntil - this.clock.time
      console.log(`... worked for ${formatUs(worked)} in system call\n`)
      this.clock.advance(worked)
      proc.remainingActionTime -= worked
      proc.remainingQuantum -= worked
      return
    }

    this.clock.advance(needed)
    proc.remainingQuantum -= needed
    console.log(
      `... worked for ${formatUs(needed)} in system call, request buffer cache`
    )
    proc.remainingActionTime = 0
    proc.syscallCostPaid = true
    onComplete()
  }

  private executeUserMode(proc: IProcess, onComplete: () => void): void {
    const timeSlice = Math.min(proc.remainingActionTime, proc.remainingQuantum)
    const busyUntil = this.diskController.busyUntil

    if (busyUntil !== -1 && busyUntil < this.clock.time + timeSlice) {
      const worked = busyUntil - this.clock.time
      console.log(`... worked for ${formatUs(worked)} in user mode\n`)
      this.clock.advance(worked)
      proc.remainingActionTime -= worked
      proc.remainingQuantum -= worked
      return
    }

    this.clock.advance(timeSlice)
    proc.remainingActionTime -= timeSlice
    proc.remainingQuantum -= timeSlice

    if (proc.remainingActionTime === 0) {
      console.log(
        `... worked for ${formatUs(timeSlice)} in user mode (completed)`
      )
      onComplete()
    } else {
      console.log(`... worked for ${formatUs(timeSlice)} in user mode\n`)
      this.processManager.suspendCurrentProcess()
    }
  }
}
