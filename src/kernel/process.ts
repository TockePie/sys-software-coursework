import type { IOOperation, ProcessState } from '../types/index.js'

type SubStep = 'PRE_WRITE' | 'SYSCALL' | 'POST_READ' | 'DONE'

export class Process {
  public currentOpIndex = 0
  public state: ProcessState = 'READY'
  public isResumingFromIO = false

  public remainingActionTime = 0
  public remainingQuantum = 0
  public syscallCostPaid = false
  public subStep: SubStep = 'SYSCALL'

  constructor(
    public readonly id: string,
    public readonly ops: IOOperation[]
  ) {
    this.initCurrentOpSubStep()
  }

  public get currentOp(): IOOperation | null {
    return this.ops[this.currentOpIndex] ?? null
  }

  public initCurrentOpSubStep() {
    const op = this.currentOp
    if (!op) {
      this.subStep = 'DONE'
      this.state = 'EXITED'
      return
    }
    this.subStep = op.type === 'w' ? 'PRE_WRITE' : 'SYSCALL'
  }

  public advanceToNextOp() {
    this.currentOpIndex++
    this.syscallCostPaid = false
    this.initCurrentOpSubStep()
  }

  public isCompleted() {
    return this.subStep === 'DONE'
  }
}
