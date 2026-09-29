import { HeadDirection, type DiskIORequest } from '@/types/index.js'

export function pickBoundaryRequest(
  list: DiskIORequest[],
  direction: HeadDirection
): DiskIORequest {
  const req = direction === HeadDirection.OUT ? list[0] : list[list.length - 1]
  if (!req) throw new Error('Cannot pick boundary request from an empty list')
  return req
}
