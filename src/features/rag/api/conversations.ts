import { request } from '../../../api/http';
import type { RagConversation } from './types';

export const RAG_AGENT_KEY = 'rag_agent';
const PAGE_LIMIT = 100;

/**
 * One space's RAG threads. `spaceId` is FIRST and has no default, so a call
 * site that was not migrated fails `tsc` instead of quietly listing the wrong
 * space (frontend plan §ف-٣).
 *
 * Both filters are sent: `space_id` alone would also return threads belonging
 * to other agents that happen to live in this space.
 */
export async function listRagConversations(spaceId: string): Promise<RagConversation[]> {
  const page = await request('/api/v1/conversations', 'get', {
    query: { space_id: spaceId, agent_key: RAG_AGENT_KEY, limit: PAGE_LIMIT },
  });
  return page.data;
}

export function getRagConversation(conversationId: string): Promise<RagConversation> {
  return request('/api/v1/conversations/{conversation_id}', 'get', {
    path: { conversation_id: conversationId },
  });
}

/**
 * BE-RAG-003. `route` is a ROUTING KEY (a `ModelOut.capability` from
 * `listRagModels`), never a model name: the server picks the provider/model
 * pair from configuration, so pinning the key is what moves both together.
 * `null` unpins and returns the thread to its agent's own route.
 */
export function pinRagConversationModel(
  conversationId: string,
  route: string | null,
): Promise<RagConversation> {
  return request('/api/v1/conversations/{conversation_id}/model', 'put', {
    path: { conversation_id: conversationId },
    body: { route },
  });
}

/**
 * Start a thread INSIDE a space. The space is fixed at creation — a thread is
 * never moved afterwards — so this is the only moment it is stated, and the
 * pins that thread can hold are constrained to that space from here on.
 */
export function createRagConversation(spaceId: string, title: string): Promise<RagConversation> {
  return request('/api/v1/conversations', 'post', {
    body: { space_id: spaceId, agent_key: RAG_AGENT_KEY, title: title || null },
  });
}

/**
 * BE-RAG-001. `title` is required to be PRESENT by the contract — sending
 * `null` clears it — so an empty title is normalised to null here rather than
 * dropped, which would be a 422.
 */
export function renameRagConversation(
  conversationId: string,
  title: string,
): Promise<RagConversation> {
  return request('/api/v1/conversations/{conversation_id}', 'patch', {
    path: { conversation_id: conversationId },
    body: { title: title.trim() || null },
  });
}

export async function deleteRagConversation(conversationId: string): Promise<void> {
  await request('/api/v1/conversations/{conversation_id}', 'delete', {
    path: { conversation_id: conversationId },
  });
}
