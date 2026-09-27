import type { DiskIORequest } from '@/types/disk-io-request.js'

const SEPARATOR = ', '
const formatRequest = ({ track, sector }: DiskIORequest): string =>
  `(${track}:${sector})`

export function formatBuffers(list: DiskIORequest[]): string {
  if (list.length === 0) return ''

  return list.map(formatRequest).join(SEPARATOR) + SEPARATOR
}
