/**
 * Конфігурація системи та часові параметри (усі часи в мікросекундах - us)
 */
export class SystemConfig {
  public syscall_read_time = 150
  public syscall_write_time = 150
  public disk_intr_time = 50
  public quantum_time = 20_000
  public before_writing_time = 7_000
  public after_reading_time = 7_000

  public buffers_num = 7
  public list2_n = 2

  public tracks_num = 10
  public sectors_per_track = 500
  public track_seek_time = 500
  public rewind_seek_time = 10

  public rotation_delay_time = 4_000
  public sector_access_time = 16

  public track_read_max?: number // Для алгоритму LOOK

  constructor(overrides: Partial<SystemConfig> = {}) {
    Object.assign(this, overrides)
  }
}
