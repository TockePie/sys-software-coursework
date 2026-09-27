import type { TwoSegmentLRUCache } from '@/kernel/cache/two-segment-lru-cache.js'
import type { Process } from '@/kernel/process.js'
import type { SystemConfig } from '@/types/index.js'

import { formatUs } from './format-us.js'

export class Reporter {
  static printHeader(
    config: SystemConfig,
    schedulerName: string,
    processes: Process[]
  ): void {
    const schedName =
      schedulerName === 'LOOK'
        ? `LOOK (track_read_max ${config.track_read_max ?? 1})`
        : schedulerName

    console.log(`Buffer cache LRU (list2_n ${config.list2_n})`)
    console.log(`Device strategy ${schedName}\n`)

    for (const p of processes) {
      console.log(`SCHEDULER: Process \`${p.id}\` was added`)
      const opsStr = p.ops.map((o) => `{'${o.type}',${o.sector}}`).join(', ')
      console.log(`    {${opsStr}, }\n`)
    }

    console.log(`Settings:`)
    console.log(`    syscall_read_time   ${config.syscall_read_time}`)
    console.log(`    syscall_write_time  ${config.syscall_write_time}`)
    console.log(`    disk_intr_time      ${config.disk_intr_time}`)
    console.log(
      `    quantum_time        ${Reporter.fmtNum(config.quantum_time)}`
    )
    console.log(
      `    before_writing_time ${Reporter.fmtNum(config.before_writing_time)}`
    )
    console.log(
      `    after_reading_time  ${Reporter.fmtNum(config.after_reading_time)}\n`
    )
    console.log(`    buffers_num         ${config.buffers_num}\n`)
    console.log(`    tracks_num          ${config.tracks_num}`)
    console.log(`    sectors_per_track   ${config.sectors_per_track}`)
    console.log(`    track_seek_time     ${config.track_seek_time}`)
    console.log(`    rewind_seek_time    ${config.rewind_seek_time}\n`)
    console.log(
      `    rotation_delay_time ${Reporter.fmtNum(config.rotation_delay_time)}`
    )
    console.log(`    sector_access_time  ${config.sector_access_time}\n`)
  }

  static printShutdown(currentTime: number, cache: TwoSegmentLRUCache): void {
    console.log(`SCHEDULER: RunQ is empty`)
    console.log(`SCHEDULER: All processes completed`)
    console.log(`SCHEDULER: Flushing buffer cache`)

    cache
      .getAllBuffers()
      .toReversed()
      .forEach((b) => {
        console.log(`CACHE: Buffer (${b.track}:${b.sector}) removed from cache`)
      })

    console.log(`\nSCHEDULER: ${formatUs(currentTime)} (NEXT ITERATION)`)
    console.log(`SCHEDULER: Scheduler has nothing to do, exit`)
  }

  private static fmtNum(n: number) {
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, "'")
  }
}
