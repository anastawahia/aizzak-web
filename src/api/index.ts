import { request, API_BASE_URL } from './http';
import type {
  Agent,
  ApiMessage,
  AuthorizeResult,
  Connection,
  Connector,
  Conversation,
  Credential,
  GmailStatus,
  MediaJob,
  MediaJobCreate,
  Message,
  MyProvider,
  ProviderTestResult,
  UsableModel,
  User,
  Workspace,
  WorkspaceAgent,
} from './models';
import type { components } from './schema';

export { API_BASE_URL };
export type * from './models';
export default API_BASE_URL;

const PAGE_LIMIT = 100;
const FILE_AGENT_KEY = 'file_editing_agent';
const RAG_AGENT_KEY = 'rag_agent';

type AgentTurn = {
  conversation_id: string;
  message: ApiMessage;
  usage: { prompt_tokens: number; completion_tokens: number };
};

function unavailable(feature: string): never {
  throw new Error(`${feature} is not available in the current AIZZAK API.`);
}

function contentText(content: Record<string, unknown>): string {
  for (const key of ['text', 'answer', 'content', 'message']) {
    const value = content[key];
    if (typeof value === 'string') return value;
  }
  return Object.keys(content).length ? JSON.stringify(content, null, 2) : '';
}

function toMessage(message: ApiMessage): Message {
  return {
    id: message.id,
    role: message.role,
    content: contentText(message.content),
    created_at: message.created_at,
    tokens_used: message.token_count ?? 0,
  };
}

function toAgent(conversation: Conversation): Agent {
  return {
    id: conversation.id,
    name: conversation.title || conversation.agent_key.replaceAll('_', ' '),
    model_name: conversation.agent_key,
    created_at: conversation.created_at,
    kind: conversation.agent_key === RAG_AGENT_KEY ? 'rag' : 'chat',
    agent_key: conversation.agent_key,
  };
}

// -----------------------------------------------------------------------------
// Session + workspace
// -----------------------------------------------------------------------------

export async function logoutCurrentSession(): Promise<void> {
  await request('/api/v1/me/logout', 'post');
}

/** Server-observed activity signal; the server owns the online window. */
export async function recordSessionHeartbeat() {
  return request('/api/v1/me/heartbeat', 'post');
}

export type MeContext = components['schemas']['MeContextOut'];

/** Authoritative roles and permissions for the signed-in user. */
export async function getMeContext(): Promise<MeContext> {
  return request('/api/v1/me/context', 'get');
}

export async function getWorkspace(): Promise<Workspace> {
  return request('/api/v1/workspace', 'get');
}

export async function patchWorkspace(name: string): Promise<Workspace> {
  return request('/api/v1/workspace', 'patch', { body: { name } });
}

/** Compatibility projection for account UI while it migrates to Workspace. */
export async function syncUser(
  firebaseUid: string,
  email: string,
  username?: string | null,
): Promise<User> {
  let workspace = await getWorkspace();
  if (username?.trim() && workspace.name !== username.trim()) {
    workspace = await patchWorkspace(username.trim());
  }
  return {
    id: workspace.id,
    firebase_uid: firebaseUid,
    email,
    username: workspace.name,
    photo_url: null,
    is_admin: false,
    is_disabled: workspace.status !== 'active',
    created_at: workspace.created_at,
  };
}

export async function updateUsername(
  _firebaseUid: string,
  username: string,
): Promise<User> {
  const workspace = await patchWorkspace(username);
  return {
    id: workspace.id,
    firebase_uid: '',
    email: '',
    username: workspace.name,
    photo_url: null,
    is_admin: false,
    is_disabled: workspace.status !== 'active',
    created_at: workspace.created_at,
  };
}

export async function deleteUser(_firebaseUid: string): Promise<never> {
  return unavailable('Account deletion');
}

export async function updatePhoto(_firebaseUid: string, _photoUrl: string): Promise<never> {
  return unavailable('Workspace profile photos');
}

export async function sendHeartbeat(_firebaseUid: string): Promise<void> {
  await recordSessionHeartbeat();
}

// -----------------------------------------------------------------------------
// Built-in agents + conversations
// -----------------------------------------------------------------------------

export async function listWorkspaceAgents(): Promise<WorkspaceAgent[]> {
  const page = await request('/api/v1/agents', 'get');
  return page.data;
}

export async function listConversations(
  spaceId: string,
  agentKey: string,
): Promise<Conversation[]> {
  const page = await request('/api/v1/conversations', 'get', {
    query: { space_id: spaceId, agent_key: agentKey, limit: PAGE_LIMIT },
  });
  return page.data;
}

export async function createConversation(
  spaceId: string,
  agentKey: string,
  title?: string | null,
): Promise<Conversation> {
  return request('/api/v1/conversations', 'post', {
    body: { space_id: spaceId, agent_key: agentKey, title: title || null },
  });
}

/**
 * The space the file-editing agent's threads live in — its OLDEST one.
 *
 * This is a stopgap, and deliberately a visible one. Every conversation now
 * belongs to a space, including the ones on the Dashboard, but the Dashboard
 * has no space concept in its UI and the spaces plan put everything outside
 * `/rag` out of scope. So rather than invent a picker there, this resolves the
 * same space on every call — `listSpaces` is newest-first, so the last row is
 * the workspace's first space, the one closest to the "main space" the backend
 * plan describes but does not yet provision automatically.
 *
 * Two known consequences, neither silent:
 *   • those threads are counted by `conversation_count` on that space's card in
 *     `/rag`, while the space's own left column lists only `rag_agent` ones —
 *     the card can therefore read higher than the panel;
 *   • a workspace with more than `PAGE_LIMIT` spaces would not have its oldest
 *     on the first page.
 * Both disappear the moment the Dashboard is given a real space of its own.
 */
async function fileAgentSpaceId(): Promise<string | null> {
  const page = await request('/api/v1/spaces', 'get', { query: { limit: PAGE_LIMIT } });
  return page.data.at(-1)?.id ?? null;
}

export async function getConversation(conversationId: string): Promise<Conversation> {
  return request('/api/v1/conversations/{conversation_id}', 'get', {
    path: { conversation_id: conversationId },
  });
}

export async function deleteConversation(conversationId: string): Promise<void> {
  await request('/api/v1/conversations/{conversation_id}', 'delete', {
    path: { conversation_id: conversationId },
  });
}

export async function listConversationMessages(conversationId: string): Promise<ApiMessage[]> {
  const page = await request('/api/v1/conversations/{conversation_id}/messages', 'get', {
    path: { conversation_id: conversationId },
    query: { limit: PAGE_LIMIT },
  });
  return page.data;
}

export async function postConversationMessage(
  conversationId: string,
  text: string,
): Promise<ApiMessage> {
  const turn = await request('/api/v1/conversations/{conversation_id}/messages', 'post', {
    path: { conversation_id: conversationId },
    body: { content: { text }, stream: false },
  }) as AgentTurn;
  return turn.message;
}

// Compatibility names consumed by the existing Dashboard/Chat screens.
export async function listAgents(_userId?: string | number): Promise<Agent[]> {
  const spaceId = await fileAgentSpaceId();
  // A workspace with no space yet has no threads either, by construction —
  // every thread is inside one. An empty list is the true answer, not an error.
  if (!spaceId) return [];
  return (await listConversations(spaceId, FILE_AGENT_KEY)).map(toAgent);
}

export async function createAgent(name: string, _modelName?: string): Promise<Agent> {
  const spaceId = await fileAgentSpaceId();
  if (!spaceId) unavailable('Creating an agent before any space exists');
  return toAgent(await createConversation(spaceId, FILE_AGENT_KEY, name));
}

export async function getAgent(agentId: string | number): Promise<Agent> {
  return toAgent(await getConversation(String(agentId)));
}

export async function deleteAgent(agentId: string | number): Promise<void> {
  await deleteConversation(String(agentId));
}

export async function renameAgent(_agentId: string | number, _name: string): Promise<never> {
  return unavailable('Conversation renaming');
}

export async function updateAgentModel(
  _agentId: string | number,
  _modelName: string,
): Promise<never> {
  return unavailable('Per-conversation model selection');
}

export async function getAgentMessages(agentId: string | number): Promise<Message[]> {
  return (await listConversationMessages(String(agentId))).map(toMessage);
}

export async function sendAgentMessage(
  agentId: string | number,
  content: string,
): Promise<Message> {
  return toMessage(await postConversationMessage(String(agentId), content));
}

export async function deleteMessage(_messageId: string | number): Promise<never> {
  return unavailable('Individual message deletion');
}

// -----------------------------------------------------------------------------
// Credentials + Gmail integration
// -----------------------------------------------------------------------------

const CLOUD_PROVIDERS = [
  { key: 'openai', label: 'OpenAI' },
  { key: 'gemini', label: 'Google Gemini' },
  { key: 'claude', label: 'Anthropic Claude' },
  { key: 'openrouter', label: 'OpenRouter' },
] as const;

async function listCredentials(): Promise<Credential[]> {
  const page = await request('/api/v1/credentials', 'get');
  return page.data;
}

async function createCredential(provider: string, secret: string): Promise<Credential> {
  return request('/api/v1/credentials', 'post', {
    body: { provider, scope: 'user', label: provider, secret },
  });
}

async function removeCredential(id: string): Promise<void> {
  await request('/api/v1/credentials/{credential_id}', 'delete', {
    path: { credential_id: id },
  });
}

export async function getMyProviders(): Promise<{ providers: MyProvider[]; enc_configured: boolean }> {
  const credentials = await listCredentials();
  return {
    enc_configured: true,
    providers: CLOUD_PROVIDERS.map(({ key, label }) => {
      const stored = credentials.find((credential) => credential.provider === key);
      const active = stored?.status === 'active';
      return {
        key,
        label,
        kind: 'cloud',
        requires_user_key: true,
        admin_enabled: true,
        has_global_key: false,
        has_user_key: Boolean(stored),
        key_last4: '',
        active,
        source: active ? 'user' : null,
      };
    }),
  };
}

export async function setProviderKey(provider: string, apiKey: string): Promise<Credential> {
  await deleteProviderKey(provider);
  return createCredential(provider, apiKey);
}

export async function deleteProviderKey(provider: string): Promise<void> {
  const credentials = await listCredentials();
  await Promise.all(
    credentials.filter((credential) => credential.provider === provider)
      .map((credential) => removeCredential(credential.id)),
  );
}

export async function testProviderKey(_provider: string, _apiKey: string): Promise<ProviderTestResult> {
  return {
    ok: false,
    error: 'AIZZAK stores credentials securely but does not expose a key-test endpoint.',
  };
}

async function listConnectors(): Promise<Connector[]> {
  const page = await request('/api/v1/integrations/connectors', 'get');
  return page.data;
}

async function listConnections(): Promise<Connection[]> {
  const page = await request('/api/v1/integrations/connections', 'get', {
    query: { limit: PAGE_LIMIT },
  });
  return page.data;
}

function isGmailKey(key: string): boolean {
  return key.toLowerCase().includes('gmail');
}

export async function getGmailStatus(_userId?: string | number): Promise<GmailStatus> {
  const connection = (await listConnections()).find(
    (item) => isGmailKey(item.connector_key) && item.status === 'connected',
  );
  return { connected: Boolean(connection), email: connection?.display_name ?? null };
}

export async function getGmailAuthUrl(_userId?: string | number): Promise<string | null> {
  const connector = (await listConnectors()).find((item) => isGmailKey(item.key));
  if (!connector) throw new Error('Gmail connector is not configured on this deployment.');
  const connection = await request('/api/v1/integrations/connections', 'post', {
    body: { connector_key: connector.key, scopes: connector.scopes },
  });
  const authorization = await request(
    '/api/v1/integrations/connections/{connection_id}/authorize',
    'post',
    { path: { connection_id: connection.id } },
  ) as AuthorizeResult;
  return authorization.authorize_url;
}

export async function disconnectGmail(_userId?: string | number): Promise<void> {
  const connections = (await listConnections()).filter((item) => isGmailKey(item.connector_key));
  await Promise.all(connections.map((connection) => request(
    '/api/v1/integrations/connections/{connection_id}',
    'delete',
    { path: { connection_id: connection.id } },
  )));
}

// -----------------------------------------------------------------------------
// Models, media, and intentionally unsupported legacy summary export
// -----------------------------------------------------------------------------

export async function listModels(): Promise<UsableModel[]> {
  return [{
    name: 'aizzak-managed',
    provider: 'aizzak',
    provider_label: 'AIZZAK managed routing',
    kind: 'cloud',
    tool_calling: true,
  }];
}

export async function listOllamaModels(): Promise<string[]> {
  return [];
}

export async function createMediaJob(input: MediaJobCreate): Promise<MediaJob> {
  return request('/api/v1/media/jobs', 'post', { body: input }) as Promise<MediaJob>;
}

export type SummaryKind = 'full' | 'overview';
export type SummaryLang = 'auto' | 'ar' | 'en';
export interface SummaryExportOptions {
  format?: 'pdf' | 'docx';
  kind?: SummaryKind;
  lang?: SummaryLang;
}

export async function exportSummary(): Promise<never> { return unavailable('File summaries'); }
export async function startSummaryExportJob(): Promise<never> { return unavailable('File summaries'); }
export async function downloadSummaryExport(): Promise<never> { return unavailable('File summaries'); }

export async function submitContact(_form: {
  name: string;
  email: string;
  topic?: string;
  message: string;
}): Promise<never> {
  return unavailable('Contact form submission');
}
