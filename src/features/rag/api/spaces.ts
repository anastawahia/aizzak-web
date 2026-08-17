import { request } from '../../../api/http';
import type { RagSpace } from './types';

const PAGE_LIMIT = 100;

/**
 * The per-space storage ceiling, in bytes (1 GiB).
 *
 * It mirrors the server's `Limits.max_space_bytes` and is NOT read from the
 * API — no route publishes it, because it is an operator setting rather than a
 * property of any one space. So this constant only ever drives what the meter
 * DISPLAYS and the pre-flight refusal in `WorkspaceFiles`; the real guard is
 * the server's own check, which answers `409 spaces.quota_exceeded`. If the
 * operator raises the setting, this number is stale in the same harmless
 * direction: the UI refuses early, the server would have accepted.
 */
export const SPACE_QUOTA_BYTES = 1_073_741_824;

/**
 * The workspace's spaces, each carrying what it holds.
 *
 * `bytes_used` / `file_count` / `conversation_count` are composed server-side
 * per call, which is why every screen that changes a space's contents re-reads
 * this rather than adjusting numbers locally: a count kept in the client
 * drifts the moment a second tab uploads or deletes, and a quota meter that
 * lies is worse than no meter (frontend plan §ف-٧).
 */
export async function listSpaces(): Promise<RagSpace[]> {
  const page = await request('/api/v1/spaces', 'get', { query: { limit: PAGE_LIMIT } });
  return page.data;
}

/**
 * Mint a space. A name already taken in this workspace comes back as
 * `409 spaces.duplicate_name`, so the caller renders the server's message
 * instead of pre-checking the list it holds — which would answer the same
 * question one round trip earlier, and wrongly under a race.
 *
 * The counters on the returned space are zeros the server did not have to
 * query for: a space inserted one statement ago owns nothing.
 */
export function createSpace(name: string): Promise<RagSpace> {
  return request('/api/v1/spaces', 'post', { body: { name } });
}

/** Rename a space and get it back renamed — counters composed, unlike POST. */
export function renameSpace(spaceId: string, name: string): Promise<RagSpace> {
  return request('/api/v1/spaces/{space_id}', 'patch', {
    path: { space_id: spaceId },
    body: { name },
  });
}

/**
 * Delete a space AND everything inside it — files, conversations, knowledge
 * documents and their vectors, in one cascade with no undo.
 *
 * This is the most destructive call the client can make, which is why the
 * confirmation in front of it names the real file and conversation counts
 * (frontend plan §ف-٤) rather than asking "are you sure?" about an amount the
 * user cannot see. Re-deleting is another 204: the cascade is idempotent, so a
 * retry repairs a run that died mid-way instead of failing.
 */
export async function deleteSpace(spaceId: string): Promise<void> {
  await request('/api/v1/spaces/{space_id}', 'delete', { path: { space_id: spaceId } });
}
