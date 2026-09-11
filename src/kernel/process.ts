import type { IOOperation, ProcessState } from "../types/index.js";
export type SubStep = "PRE_WRITE" | "SYSCALL" | "POST_READ" | "DONE";

export class Process {
  public readonly id: string;
  public readonly ops: IOOperation[];
  public currentOpIndex = 0;
  public state: ProcessState = "READY";
  public isResumingFromIO = false;

  public remainingActionTime = 0;
  public remainingQuantum = 0;
  public syscallCostPaid = false;
  public subStep: SubStep = "SYSCALL";

  constructor(id: string, ops: IOOperation[]) {
    this.id = id;
    this.ops = ops;
    this.initCurrentOpSubStep();
  }

  public get currentOp(): IOOperation | null {
    return this.currentOpIndex < this.ops.length
      ? this.ops[this.currentOpIndex]
      : null;
  }

  public initCurrentOpSubStep(): void {
    const op = this.currentOp;
    if (!op) {
      this.subStep = "DONE";
      this.state = "EXITED";
      return;
    }
    this.subStep = op.type === "w" ? "PRE_WRITE" : "SYSCALL";
  }

  public advanceToNextOp(): void {
    this.currentOpIndex++;
    this.syscallCostPaid = false;
    this.initCurrentOpSubStep();
  }

  public isCompleted(): boolean {
    return this.currentOpIndex >= this.ops.length && this.subStep === "DONE";
  }
}
