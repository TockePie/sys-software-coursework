import { FlookScheduler } from '../hardware/disk/flook.js'
import { Process } from '../kernel/process.js'
import { Simulator } from '../kernel/simulator.js'
import { SystemConfig } from '../types/system-config.js'

/**
 * Сценарій FLOOK (Варіант 4): робота активної та відкладеної черг
 */
export function runScenarioFlook(): void {
  const config = new SystemConfig()
  const scheduler = new FlookScheduler(config)
  const sim = new Simulator(config, scheduler)

  sim.addProcess(
    new Process('yyy', [
      { type: 'r', sector: 1000 },
      { type: 'r', sector: 100 }
    ])
  )
  sim.addProcess(
    new Process('qqq', [
      { type: 'w', sector: 150 },
      { type: 'r', sector: 700 }
    ])
  )
  sim.addProcess(new Process('eee', [{ type: 'r', sector: 3000 }]))
  sim.run()
}
