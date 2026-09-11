import type { SystemConfig } from "../../types/index.js";

export const baseConfig: SystemConfig = {
  syscall_read_time: 150,
  syscall_write_time: 150,
  disk_intr_time: 50,
  quantum_time: 20000,
  before_writing_time: 7000,
  after_reading_time: 7000,
  buffers_num: 7,
  list2_n: 2,
  tracks_num: 10,
  sectors_per_track: 500,
  track_seek_time: 500,
  rewind_seek_time: 10,
  rotation_delay_time: 4000,
  sector_access_time: 16,
};
