import type { DiskIORequest } from '../../../types/disk-io-request.js'

export function formatBuffers(list: DiskIORequest[]) {
  return (
    list.map((b) => `(${b.track}:${b.sector})`).join(', ') +
    (list.length ? ', ' : '')
  )
}
