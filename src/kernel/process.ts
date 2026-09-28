import {
  ProcessState,
  ProcessSubStep,
  type IOOperation,
  type IProcess
} from '@/types/index.js'

export class Process implements IProcess {
  public currentOpIndex = 0
  public state: ProcessState = ProcessState.READY
  public isResumingFromIO = false

  public remainingActionTime = 0
  public remainingQuantum = 0
  public syscallCostPaid = false
  public subStep: ProcessSubStep = ProcessSubStep.SYSCALL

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
      this.subStep = ProcessSubStep.DONE
      this.state = ProcessState.EXITED
      return
    }
    this.subStep =
      op.type === 'w' ? ProcessSubStep.PRE_WRITE : ProcessSubStep.SYSCALL
  }

  public advanceToNextOp() {
    this.currentOpIndex++
    this.syscallCostPaid = false
    this.initCurrentOpSubStep()
  }

  public isCompleted() {
    return this.subStep === ProcessSubStep.DONE
  }
}
