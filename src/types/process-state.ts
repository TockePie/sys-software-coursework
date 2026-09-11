/**
 * Стани виконання процесу в системі
 */
export type ProcessState =
  "READY" | "USER_COMPUTING" | "KERNEL_SYSCALL" | "BLOCKED_IO" | "EXITED";
