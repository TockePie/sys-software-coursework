import { FifoScheduler } from "../disk/fifo.js";
import { FlookScheduler } from "../disk/flook.js";
import { LookScheduler } from "../disk/look.js";
import { Process } from "../kernel/process.js";
import { Simulator } from "../kernel/simulator.js";
import type { SystemConfig } from "../types/index.js";

const baseConfig: SystemConfig = {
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

/**
 * Сценарій 1 (output1.txt): 1 процес читає сектор 100
 */
export function runScenario1(): void {
  const scheduler = new FifoScheduler(baseConfig);
  const sim = new Simulator(baseConfig, scheduler);

  sim.addProcess(new Process("yyy", [{ type: "r", sector: 100 }]));
  sim.run();
}

/**
 * Сценарій 4 (output4.txt): 2 процеси одночасно читають сектор 100
 */
export function runScenario4(): void {
  const scheduler = new FifoScheduler(baseConfig);
  const sim = new Simulator(baseConfig, scheduler);

  sim.addProcess(new Process("yyy", [{ type: "r", sector: 100 }]));
  sim.addProcess(new Process("qqq", [{ type: "r", sector: 100 }]));
  sim.run();
}

/**
 * Сценарій 7 (output7.txt): 3 процеси читають сектори 100, 110, 1500; LOOK (track_read_max 1)
 */
export function runScenario7(): void {
  const config: SystemConfig = { ...baseConfig, track_read_max: 1 };
  const scheduler = new LookScheduler(config, 1);
  const sim = new Simulator(config, scheduler);

  sim.addProcess(new Process("yyy", [{ type: "r", sector: 100 }]));
  sim.addProcess(new Process("qqq", [{ type: "r", sector: 110 }]));
  sim.addProcess(new Process("eee", [{ type: "r", sector: 1500 }]));
  sim.run();
}

/**
 * Сценарій 8 (output8.txt): 3 процеси читають сектори 100, 110, 1500; LOOK (track_read_max 2)
 */
export function runScenario8(): void {
  const config: SystemConfig = { ...baseConfig, track_read_max: 2 };
  const scheduler = new LookScheduler(config, 2);
  const sim = new Simulator(config, scheduler);

  sim.addProcess(new Process("yyy", [{ type: "r", sector: 100 }]));
  sim.addProcess(new Process("qqq", [{ type: "r", sector: 110 }]));
  sim.addProcess(new Process("eee", [{ type: "r", sector: 1500 }]));
  sim.run();
}

/**
 * Сценарій FLOOK (Варіант 4): робота активної та відкладеної черг
 */
export function runScenarioFlook(): void {
  const scheduler = new FlookScheduler(baseConfig);
  const sim = new Simulator(baseConfig, scheduler);

  sim.addProcess(
    new Process("yyy", [
      { type: "r", sector: 1000 },
      { type: "r", sector: 100 },
    ]),
  );
  sim.addProcess(
    new Process("qqq", [
      { type: "w", sector: 150 },
      { type: "r", sector: 700 },
    ]),
  );
  sim.addProcess(new Process("eee", [{ type: "r", sector: 3000 }]));
  sim.run();
}
