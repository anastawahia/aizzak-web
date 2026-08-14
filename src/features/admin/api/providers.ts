import type { components } from '../../../api/schema';
import { request } from '../../../api/http';

export type PlatformProvider = components['schemas']['PlatformProviderOut'];
export type PlatformProviderKey = components['schemas']['PlatformProviderKeyOut'];
export type PlatformProviderKeyChange = components['schemas']['PlatformProviderKeyChangeOut'];
export type PlatformProviderProbe = components['schemas']['PlatformProviderProbeOut'];

/**
 * The providers this deployment can route to, with the platform's own keys
 * (`BE-ADM-010`).
 *
 * The list is the routing table, so it never contains a provider nothing on
 * this deployment would call. A null `key` means the PLATFORM supplies none —
 * not that the provider is unusable: a workspace holding its own credential
 * still resolves, and this surface has no way to see that.
 */
export function listPlatformProviders(): Promise<{ data: PlatformProvider[] }> {
  return request('/api/v1/admin/providers', 'get', {});
}

/**
 * Store or rotate the platform key for one provider (`BE-ADM-011`).
 *
 * This is also how a provider is enabled platform-wide; there is no separate
 * flag, because routing is boot-time configuration a runtime toggle could not
 * change. The secret leaves the browser once and is never returned by any
 * route — callers must not keep it after this resolves.
 */
export function putPlatformProviderKey(
  provider: string,
  secret: string,
  reason: string,
  label?: string,
): Promise<PlatformProviderKeyChange> {
  return request(`/api/v1/admin/providers/${encodeURIComponent(provider)}/key`, 'put', {
    body: label ? { secret, reason, label } : { secret, reason },
  });
}

/**
 * Withdraw the platform key for one provider (`BE-ADM-011`), idempotently.
 *
 * Revoke, not erase: the row stays as `revoked` so the change remains
 * explicable later. `changed: false` means there was no active key to take.
 * Workspaces holding their own key for this provider keep working.
 */
export function deletePlatformProviderKey(
  provider: string,
  reason: string,
): Promise<PlatformProviderKeyChange> {
  return request(`/api/v1/admin/providers/${encodeURIComponent(provider)}/key`, 'delete', {
    body: { reason },
  });
}

/**
 * Spend one minimal live call and report whether the key works (`BE-ADM-012`).
 *
 * Pass `secret` to test a candidate before committing it — nothing is written
 * anywhere. Omit it to test the stored key, which is the only way to answer
 * why a provider is failing right now. A rejected key resolves normally with
 * `ok: false`: the request succeeded, and its answer is that the credential
 * did not. Only failures of the probe itself (unconfigured provider, no stored
 * key, rate limit) reject.
 */
export function probePlatformProvider(
  provider: string,
  secret?: string,
): Promise<PlatformProviderProbe> {
  return request(`/api/v1/admin/providers/${encodeURIComponent(provider)}/probe`, 'post', {
    body: secret ? { secret } : {},
  });
}
