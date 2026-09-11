import type { DiskIORequest } from "./disk-io-request.js";

/**
 * Рішення планувальника щодо наступного переміщення
 */
export interface DiskMoveDecision {
  request: DiskIORequest;
  seekTime: number;
  description: string;
}
