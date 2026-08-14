import type { components } from '../../../api/schema';
import { request } from '../../../api/http';

export type AdminContext = components['schemas']['MeContextOut'];

export function getAdminContext(): Promise<AdminContext> {
  return request('/api/v1/me/context', 'get');
}
