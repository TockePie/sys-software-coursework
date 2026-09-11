/**
 * Конфігурація системи та часові параметри (усі часи в мікросекундах - us)
 */
export interface SystemConfig {
  syscall_read_time: number;
  syscall_write_time: number;
  disk_intr_time: number;
  quantum_time: number;
  before_writing_time: number;
  after_reading_time: number;

  buffers_num: number;
  list2_n: number;

  tracks_num: number;
  sectors_per_track: number;
  track_seek_time: number;
  rewind_seek_time: number;

  rotation_delay_time: number;
  sector_access_time: number;

  track_read_max?: number; // Для алгоритму LOOK
}

/**
 * Опис операції введення-виведення для процесу
 */
export interface IOOperation {
  type: "r" | "w";
  sector: number;
}

/**
 * Стани виконання процесу в системі
 */
export type ProcessState =
  "READY" | "USER_COMPUTING" | "KERNEL_SYSCALL" | "BLOCKED_IO" | "EXITED";

/**
 * Елемент буферного кешу
 */
export interface CacheBuffer {
  track: number;
  sector: number;
  isDirty: boolean;
}

/**
 * Напрямок руху магнітної голівки диска
 */
export type HeadDirection = "OUT" | "IN";

/**
 * Запит на введення-виведення для контролера диска
 */
export interface DiskIORequest {
  track: number;
  sector: number;
  type: "READ" | "WRITE";
  triggerProcess?: string; // ID процесу, що ініціював або чекає на операцію
  waitingProcesses: string[]; // Процеси, що чекають завершення I/O для цього сектора
}

/**
 * Рішення планувальника щодо наступного переміщення
 */
export interface DiskMoveDecision {
  request: DiskIORequest;
  seekTime: number;
  description: string;
}

/**
 * Форматування чисел з апострофом як роздільником тисяч (наприклад, 4'166 us)
 */
export function formatUs(us: number): string {
  return us.toString().replace(/\B(?=(\d{3})+(?!\d))/g, "'") + " us";
}
