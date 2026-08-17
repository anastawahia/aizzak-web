import type {
  ApiMessage,
  Conversation,
  Document,
  ReindexJob,
  Space,
  Summary,
  SummaryJob,
  WorkspaceFile,
} from '../../../api/models';

export type RagSpace = Space;
export type RagConversation = Conversation;
export type RagFile = WorkspaceFile;
export type KnowledgeDocument = Document;
export type RagReindexJob = ReindexJob;
export type RagSummary = Summary;
export type RagSummaryJob = SummaryJob;

/**
 * The two closed vocabularies a summary is keyed by (BE-RAG-009).
 *
 * `auto` is a real member, not a missing value: "answer in the document's own
 * language" is a distinct instruction whose output is a distinct artefact
 * from the same document summarised into Arabic — so all three are part of
 * the stored key, and a summary built as `auto` is not found by asking for
 * `ar`.
 */
export type SummaryKind = 'overview' | 'full';
export type SummaryLang = 'auto' | 'ar' | 'en';

/** A build is over when the server says so — these are the terminal three. */
export const SUMMARY_JOB_TERMINAL = ['succeeded', 'failed', 'cancelled'] as const;

export function isSummaryJobFinished(job: RagSummaryJob): boolean {
  return (SUMMARY_JOB_TERMINAL as readonly string[]).includes(job.status);
}

export type RagMessage = {
  id: string;
  role: string;
  content: string;
  createdAt: string;
  tokenCount: number | null;
};

/**
 * Keep the API's flexible message content at the boundary.  The UI only needs
 * readable text, while retaining an intelligible representation for a future
 * structured agent response.
 */
export function messageToRagMessage(message: ApiMessage): RagMessage {
  const content = message.content;
  const preferred = ['text', 'answer', 'content', 'message']
    .map((key) => content[key])
    .find((value): value is string => typeof value === 'string');

  return {
    id: message.id,
    role: message.role,
    content: preferred ?? (Object.keys(content).length ? JSON.stringify(content, null, 2) : ''),
    createdAt: message.created_at,
    tokenCount: message.token_count,
  };
}

export type WorkspaceKnowledgeFile = RagFile & {
  document: KnowledgeDocument | null;
};
