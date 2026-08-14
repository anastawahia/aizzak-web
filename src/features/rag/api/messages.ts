import { auth } from '../../../firebase';
import { API_BASE_URL, request } from '../../../api/http';
import { messageToRagMessage, type RagMessage } from './types';

const PAGE_LIMIT = 100;

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Extract readable text from the common, intentionally flexible SSE shapes. */
export function streamEventText(payload: unknown): string | null {
  if (typeof payload === 'string') return payload;
  if (!isRecord(payload)) return null;

  for (const key of ['delta', 'text', 'token', 'answer']) {
    if (typeof payload[key] === 'string') return payload[key];
  }
  for (const key of ['content', 'message', 'data']) {
    const nested = streamEventText(payload[key]);
    if (nested !== null) return nested;
  }
  return null;
}

/** The collected endpoint has historically returned both a bare message and a turn object. */
function responseMessage(response: unknown): RagMessage | null {
  const candidate = isRecord(response) && isRecord(response.message) ? response.message : response;
  if (!isRecord(candidate)
    || typeof candidate.id !== 'string'
    || typeof candidate.role !== 'string'
    || !isRecord(candidate.content)
    || typeof candidate.created_at !== 'string') return null;

  return messageToRagMessage({
    id: candidate.id,
    role: candidate.role,
    content: candidate.content,
    created_at: candidate.created_at,
    token_count: typeof candidate.token_count === 'number' ? candidate.token_count : null,
    seq: typeof candidate.seq === 'number' ? candidate.seq : 0,
  });
}

export async function listRagMessages(conversationId: string): Promise<RagMessage[]> {
  const page = await request('/api/v1/conversations/{conversation_id}/messages', 'get', {
    path: { conversation_id: conversationId },
    query: { limit: PAGE_LIMIT },
  });
  return page.data.map(messageToRagMessage);
}

/**
 * Send a collected JSON turn. We deliberately do not require a `message`
 * wrapper: the backend contract permits a direct JSON response as well.
 */
export async function sendRagMessage(conversationId: string, text: string): Promise<RagMessage | null> {
  const response = await request('/api/v1/conversations/{conversation_id}/messages', 'post', {
    path: { conversation_id: conversationId },
    body: { content: { text }, stream: false },
  });
  return responseMessage(response);
}

/**
 * BE-RAG-004. Soft-delete on the server: the turn leaves the transcript, but
 * its `seq` stays reserved, so the history keeps a gap rather than being
 * renumbered. The conversation id is part of the path, not a convenience —
 * it is the server's ownership check, so a message quoted against the wrong
 * thread is a 404 instead of a cross-thread delete.
 */
export async function deleteRagMessage(conversationId: string, messageId: string): Promise<void> {
  await request('/api/v1/conversations/{conversation_id}/messages/{message_id}', 'delete', {
    path: { conversation_id: conversationId, message_id: messageId },
  });
}

/**
 * Streaming support for the same endpoint. The parser intentionally exposes
 * complete SSE payloads rather than assuming an event envelope, so UI callers
 * can handle the backend's documented event shapes as they are introduced.
 */
export async function streamRagMessage(
  conversationId: string,
  text: string,
  onEvent: (payload: unknown) => void,
): Promise<void> {
  const token = await auth.currentUser?.getIdToken();
  const response = await fetch(
    `${API_BASE_URL}/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
    {
      method: 'POST',
      headers: {
        Accept: 'text/event-stream',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ content: { text }, stream: true }),
    },
  );
  if (!response.ok || !response.body) {
    const error = new Error(`Message stream failed (${response.status}).`) as Error & { status?: number };
    error.status = response.status;
    throw error;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop() ?? '';
    for (const event of events) {
      const data = event.split(/\r?\n/).filter((line) => line.startsWith('data:'))
        .map((line) => line.slice(5).trim()).join('\n');
      if (!data || data === '[DONE]') continue;
      try { onEvent(JSON.parse(data)); } catch { onEvent(data); }
    }
    if (done) break;
  }
}
