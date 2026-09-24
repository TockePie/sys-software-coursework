import { FifoScheduler } from '../hardware/disk/fifo.js'
import { Process } from '../kernel/process.js'
import { Simulator } from '../kernel/simulator.js'
import { SystemConfig } from '../types/system-config.js'

/**
 * Сценарій 4 (output4.txt): 2 процеси одночасно читають сектор 100
 */
export function runScenario4(): void {
  const config = new SystemConfig()
  const scheduler = new FifoScheduler(config)
  const sim = new Simulator(config, scheduler)

  sim.addProcess(new Process('yyy', [{ type: 'r', sector: 100 }]))
  sim.addProcess(new Process('qqq', [{ type: 'r', sector: 100 }]))
  sim.run()
}
