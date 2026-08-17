import type { components } from './schema';

type Schemas = components['schemas'];

// Native AIZZAK API resources. Keep these aliases close to the generated
// contract so a backend rename remains a compile-time failure.
export type WorkspaceAgent = Schemas['AgentOut'];
export type Workspace = Schemas['WorkspaceOut'];
export type WorkspacePatch = Schemas['WorkspacePatchIn'];
export type Space = Schemas['SpaceOut'];
export type Conversation = Schemas['ConversationOut'];
export type ConversationCreate = Schemas['ConversationCreateIn'];
export type ApiMessage = Schemas['MessageOut'];
export type MessageCreate = Schemas['MessageCreateIn'];
export type WorkspaceFile = Schemas['FileOut'];
export type FileRegister = Schemas['FileRegisterIn'];
export type FileRegisterResult = Schemas['FileRegisterOut'];
export type Credential = Schemas['CredentialOut'];
export type CredentialCreate = Schemas['CredentialCreateIn'];
export type Connector = Schemas['ConnectorOut'];
export type Connection = Schemas['ConnectionOut'];
export type AuthorizeResult = Schemas['AuthorizeOut'];
export type MediaJob = Schemas['MediaJobOut'];
export type MediaJobCreate = Schemas['MediaJobCreateIn'];
export type UsageSummary = Schemas['UsageSummaryOut'];
export type UsageLimit = Schemas['UsageLimitOut'];
export type Document = Schemas['DocumentOut'];
export type RetrievedChunk = Schemas['RetrievedChunkOut'];
export type ReindexJob = Schemas['ReindexJobOut'];
export type ReindexJobItem = Schemas['ReindexItemOut'];
export type Summary = Schemas['SummaryOut'];
export type SummaryJob = Schemas['SummaryJobOut'];

// Transitional view models used by the existing React screens. They are
// derived from native AIZZAK resources in api/index.ts; no legacy endpoint is
// called to produce them.
export interface Agent {
  id: string;
  name: string;
  model_name: string;
  created_at: string;
  kind: 'chat' | 'rag';
  agent_key: string;
}

export interface Message {
  id: string;
  role: string;
  content: string;
  created_at: string;
  tokens_used: number;
}

export interface User {
  id: string;
  firebase_uid: string;
  email: string;
  username: string;
  photo_url: string | null;
  is_admin: boolean;
  is_disabled: boolean;
  created_at: string;
}

export interface GmailStatus {
  connected: boolean;
  email: string | null;
}

export interface JobOut {
  job_id: string;
  status: string;
  detail?: string;
  progress?: number;
  error?: string | null;
}

export interface UsableModel {
  name: string;
  provider: string;
  provider_label: string;
  kind: 'local' | 'cloud';
  tool_calling: boolean;
}

export interface MyProvider {
  key: string;
  label: string;
  kind: 'cloud';
  requires_user_key: boolean;
  admin_enabled: boolean;
  has_global_key: boolean;
  has_user_key: boolean;
  key_last4: string;
  active: boolean;
  source: 'user' | 'admin' | null;
}

export interface ProviderTestResult {
  ok: boolean;
  error: string | null;
}

export interface SystemStats {
  gpu: Record<string, unknown>;
  ram: Record<string, unknown>;
  cpu: Record<string, unknown>;
}

export type RetrievalConfigValue =
  | string
  | number
  | boolean
  | Record<string, unknown>
  | null;

export interface RetrievalConfigResponse {
  ok: boolean;
  tunable_keys: string[];
  rebuild_keys: string[];
  groups: Record<string, string>;
  config: Record<string, RetrievalConfigValue>;
}

export interface RetrievalUpdateResponse extends RetrievalConfigResponse {
  message?: string;
  updated?: string[];
}
