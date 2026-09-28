import { ProcessState, ProcessSubStep, type IProcess } from '@/types/index.js'

export class ProcessManager {
  private runQ: IProcess[] = []
  public allProcesses: IProcess[] = []
  public currentProcess: IProcess | null = null

  constructor(private quantumTime: number) {}

  public addProcess(p: IProcess): void {
    this.allProcesses.push(p)
    this.runQ.push(p)
  }

  public hasUnfinishedProcesses(): boolean {
    return this.allProcesses.some((p) => !p.isCompleted())
  }

  public get isRunQEmpty(): boolean {
    return this.runQ.length === 0
  }

  public switchToNextProcess(): void {
    const nextProc = this.runQ.shift()
    if (nextProc) {
      this.currentProcess = nextProc
      this.currentProcess.remainingQuantum = this.quantumTime
    }
  }

  public blockProcess(procId: string): void {
    const p = this.allProcesses.find((x) => x.id === procId)
    if (p) p.state = ProcessState.BLOCKED_IO
    if (this.currentProcess?.id === procId) {
      this.currentProcess = null
    }
  }

  public wakeProcess(procId: string, isResumingFromIO: boolean): void {
    const p = this.allProcesses.find((x) => x.id === procId)
    if (p) {
      p.isResumingFromIO = isResumingFromIO
      p.state = ProcessState.READY
      this.runQ.push(p)
    }
  }

  public suspendCurrentProcess(): void {
    if (this.currentProcess) {
      this.runQ.push(this.currentProcess)
      this.currentProcess = null
    }
  }

  public completeCurrentProcess(): void {
    if (this.currentProcess) {
      this.currentProcess.subStep = ProcessSubStep.DONE
      this.currentProcess.state = ProcessState.EXITED
      this.currentProcess = null
    }
  }
}
