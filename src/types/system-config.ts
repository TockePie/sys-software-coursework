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
