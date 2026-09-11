import { FifoScheduler } from "../disk/fifo.js";
import { Process } from "../kernel/process.js";
import { Simulator } from "../kernel/simulator.js";
import { baseConfig } from "./shared/base-config.js";

/**
 * Сценарій 1 (output1.txt): 1 процес читає сектор 100
 */
export function runScenario1(): void {
  const scheduler = new FifoScheduler(baseConfig);
  const sim = new Simulator(baseConfig, scheduler);

  sim.addProcess(new Process("yyy", [{ type: "r", sector: 100 }]));
  sim.run();
}
