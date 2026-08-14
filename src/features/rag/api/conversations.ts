import { request } from '../../../api/http';
import type { RagConversation } from './types';

export const RAG_AGENT_KEY = 'rag_agent';
const PAGE_LIMIT = 100;

export async function listRagConversations(): Promise<RagConversation[]> {
  const page = await request('/api/v1/conversations', 'get', {
    query: { agent_key: RAG_AGENT_KEY, limit: PAGE_LIMIT },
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

export function createRagConversation(title: string): Promise<RagConversation> {
  return request('/api/v1/conversations', 'post', {
    body: { agent_key: RAG_AGENT_KEY, title: title || null },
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
