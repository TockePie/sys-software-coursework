import { FifoScheduler } from "../disk/fifo.js";
import { Process } from "../kernel/process.js";
import { Simulator } from "../kernel/simulator.js";
import { baseConfig } from "./shared/base-config.js";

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
