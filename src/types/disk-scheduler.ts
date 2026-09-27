import type { DiskIORequest } from './disk-io-request.js'
import type { DiskMoveDecision } from './disk-move-decision.js'

export interface DiskScheduler {
  readonly name: string
  schedule(req: DiskIORequest): void
  next(currentTrack: number): DiskMoveDecision | null
  complete(req: DiskIORequest): void
  printState(): void
  hasWork(): boolean
}
