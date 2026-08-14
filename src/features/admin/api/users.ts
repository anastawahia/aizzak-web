import type { components } from '../../../api/schema';
import { request } from '../../../api/http';

export type PlatformUsersPage = components['schemas']['PlatformUsersPageOut'];

export interface PlatformUsersQuery {
  limit?: number;
  offset?: number;
  /** Case-insensitive substring of the email or display name. */
  q?: string;
}

export function listPlatformUsers({
  limit = 20,
  offset = 0,
  q = '',
}: PlatformUsersQuery = {}): Promise<PlatformUsersPage> {
  const search = q.trim();
  // An emptied box reads the whole directory: sending `q=` would still be a
  // filtered request, and the stats it returns describe the filtered set.
  const query = search ? { limit, offset, q: search } : { limit, offset };
  return request('/api/v1/admin/users', 'get', { query });
}

export type PlatformUserDeletion = components['schemas']['PlatformUserDeletionOut'];

/**
 * Retire an account for good.
 *
 * Not a stronger `setPlatformUserStatus('disabled')`: the server erases the
 * email and display name and revokes every role in the same transaction, and
 * nothing here can be undone. `deleted: false` means the account was already
 * a tombstone, and `deleted_at` is then its original date.
 */
export function deletePlatformUser(userId: string, reason: string): Promise<PlatformUserDeletion> {
  return request('/api/v1/admin/users/{user_id}', 'delete', {
    path: { user_id: userId },
    body: { reason },
  });
}

export type PlatformAccountStatus = 'active' | 'disabled';

export interface PlatformUserStatusResult {
  id: string;
  workspace_id: string;
  status: PlatformAccountStatus;
  changed: boolean;
  audit_id: string | null;
  changed_at: string | null;
}

export function setPlatformUserStatus(
  userId: string,
  status: PlatformAccountStatus,
  reason: string,
): Promise<PlatformUserStatusResult> {
  return request(`/api/v1/admin/users/${encodeURIComponent(userId)}/status`, 'patch', {
    body: { status, reason },
  });
}

export type WorkspaceRole = 'owner' | 'admin' | 'member' | 'viewer';

export interface PlatformRoleResult {
  id: string;
  workspace_id: string;
  role: string;
  enabled: boolean;
  changed: boolean;
  audit_id: string | null;
  changed_at: string | null;
}

export function setPlatformWorkspaceRole(
  userId: string,
  role: WorkspaceRole,
  enabled: boolean,
  reason: string,
): Promise<PlatformRoleResult> {
  return request(`/api/v1/admin/users/${encodeURIComponent(userId)}/roles/workspace`, 'patch', {
    body: { role, enabled, reason },
  });
}

export function setPlatformAdminRole(
  userId: string,
  enabled: boolean,
  reason: string,
): Promise<PlatformRoleResult> {
  return request(`/api/v1/admin/users/${encodeURIComponent(userId)}/roles/platform-admin`, 'patch', {
    body: { enabled, reason },
  });
}
