import { request } from '../../../api/http';
import type { components } from '../../../api/schema';
import { RAG_AGENT_KEY } from './conversations';

/**
 * BE-RAG-002. `GET /api/v1/models` publishes the backend's CONFIGURED routing
 * table, not a provider's remote catalogue: every entry is a route the server
 * can actually take. So this is a read of what will answer, never a menu of
 * what might exist.
 */
export type RagModel = components['schemas']['ModelOut'];

const PAGE_LIMIT = 100;

export async function listRagModels(): Promise<RagModel[]> {
  const page = await request('/api/v1/models', 'get', {});
  return page.data;
}

/**
 * Which entry answers the RAG agent. The backend resolves a route by matching
 * the capability key exactly and falling back to the reserved `default` entry,
 * so this mirrors that order rather than guessing — a UI that named a
 * different route than the one that will run would be worse than naming none.
 *
 * Returns null when neither exists: the operator has configured no route the
 * agent could take, which the caller must render as "unconfigured" and not as
 * a loading state that never ends.
 */
export function ragModelFor(models: RagModel[]): RagModel | null {
  return (
    models.find((entry) => entry.capability === RAG_AGENT_KEY)
    ?? models.find((entry) => entry.capability === 'default')
    ?? null
  );
}
