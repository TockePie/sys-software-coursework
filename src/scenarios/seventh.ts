import { LookScheduler } from "../disk/look.js";
import { Process } from "../kernel/process.js";
import { Simulator } from "../kernel/simulator.js";
import type { SystemConfig } from "../types/index.js";
import { baseConfig } from "./shared/base-config.js";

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
