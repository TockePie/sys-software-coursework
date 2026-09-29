import {
  ProcessState,
  ProcessSubStep,
  type IOOperation
} from '@/types/index.js'

export interface IProcess {
  readonly id: string
  readonly ops: IOOperation[]

  currentOpIndex: number
  state: ProcessState
  isResumingFromIO: boolean

  remainingActionTime: number
  remainingQuantum: number
  syscallCostPaid: boolean
  subStep: ProcessSubStep

  readonly currentOp: IOOperation | null

  initCurrentOpSubStep(): void
  advanceToNextOp(): void
  isCompleted(): boolean
}
