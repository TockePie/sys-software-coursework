import type { TwoSegmentLRUCache } from '@/kernel/cache/two-segment-lru-cache.js'
import type { IProcess, SystemConfig } from '@/types/index.js'

import { formatList } from './format-list.js'
import { formatNumber } from './format-number.js'
import { formatUs } from './format-us.js'

export class Reporter {
  static printHeader(
    config: SystemConfig,
    schedulerName: string,
    processes: IProcess[]
  ): void {
    const schedName =
      schedulerName === 'LOOK'
        ? `LOOK (track_read_max ${config.track_read_max ?? 1})`
        : schedulerName

    console.log(`Buffer cache LRU (list2_n ${config.list2_n})`)
    console.log(`Device strategy ${schedName}\n`)

    for (const p of processes) {
      console.log(`SCHEDULER: Process \`${p.id}\` was added`)

      const opsString = formatList(p.ops, (op) => `{'${op.type}',${op.sector}}`)
      console.log(`    {${opsString}, }\n`)
    }

    console.log(`Settings:
    syscall_read_time ${config.syscall_read_time}
    syscall_write_time ${config.syscall_write_time}
    disk_intr_time ${config.disk_intr_time}
    quantum_time ${formatNumber(config.quantum_time)}
    before_writing_time ${formatNumber(config.before_writing_time)}
    after_reading_time ${formatNumber(config.after_reading_time)}

    buffers_num ${config.buffers_num}

    tracks_num ${config.tracks_num}
    sectors_per_track ${config.sectors_per_track}
    track_seek_time ${config.track_seek_time}
    rewind_seek_time ${config.rewind_seek_time}

    rotation_delay_time ${formatNumber(config.rotation_delay_time)}
    sector_access_time ${config.sector_access_time}
    `)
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
}
