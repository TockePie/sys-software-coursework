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
