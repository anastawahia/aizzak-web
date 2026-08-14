import type { components } from '../../../api/schema';
import { request } from '../../../api/http';

export type SystemStats = components['schemas']['SystemStatsOut'];
export type SystemGpu = components['schemas']['SystemGpuOut'];

/**
 * One live sample of the machine that served the request (`BE-ADM-007`).
 *
 * The reply is 200 even when a section failed: `cpu`/`memory` can be null and
 * `gpus` empty, each with its own `*_error`. Callers must render the reason
 * rather than treat a missing section as a request failure — the whole point
 * of the contract is that a dead GPU does not blank the page.
 *
 * `host` belongs to the reading, not to the transport: unlike every other
 * route in this app the answer depends on which replica answered.
 */
export function getSystemStats(): Promise<SystemStats> {
  return request('/api/v1/admin/system/stats', 'get', {});
}
