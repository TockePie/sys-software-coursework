/**
 * Стани виконання процесу в системі
 */
export enum ProcessState {
  READY = 'READY',
  USER_COMPUTING = 'USER_COMPUTING',
  KERNEL_SYSCALL = 'KERNEL_SYSCALL',
  BLOCKED_IO = 'BLOCKED_IO',
  EXITED = 'EXITED'
}
