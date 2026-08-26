import { request } from '../../../api/http';
import type {
  KnowledgeDocument,
  RagFile,
  RagReindexJob,
  WorkspaceKnowledgeFile,
} from './types';

const PAGE_LIMIT = 100;

// `spaceId` is the FIRST parameter of every space-scoped call below, and it
// carries no default — deliberately, and it is the whole reason these
// signatures changed rather than gaining an options bag. A space id appended
// last with a fallback would let a call site that was never updated compile
// happily and then read somebody else's space; in first position, every
// un-migrated call site is a `tsc` failure, which is exactly what a migration
// this wide needs (frontend plan §ف-٣).

export async function listRagFiles(spaceId: string): Promise<RagFile[]> {
  const page = await request('/api/v1/files', 'get', {
    query: { space_id: spaceId, limit: PAGE_LIMIT },
  });
  return page.data;
}

export async function listKnowledgeDocuments(spaceId: string): Promise<KnowledgeDocument[]> {
  const page = await request('/api/v1/knowledge/documents', 'get', {
    query: { space_id: spaceId, limit: PAGE_LIMIT },
  });
  return page.data;
}

/** A file is only indexed when its separate knowledge document says so. */
export async function listWorkspaceKnowledgeFiles(spaceId: string): Promise<WorkspaceKnowledgeFile[]> {
  const [files, documents] = await Promise.all([
    listRagFiles(spaceId),
    listKnowledgeDocuments(spaceId),
  ]);
  const documentsByFileId = new Map(documents.map((document) => [document.file_id, document]));
  return files.map((file) => ({ ...file, document: documentsByFileId.get(file.id) ?? null }));
}

/**
 * Register, upload and complete one file INTO a space.
 *
 * The space is named at registration and can never be changed afterwards (the
 * backend's decision 3: no move between spaces), so this first call is the one
 * moment the file's owner is decided — and it is also what the 1 GiB quota is
 * measured against, which is why the server can refuse here with
 * `409 spaces.quota_exceeded` before a single byte is PUT.
 */
export async function uploadRagFile(spaceId: string, file: File): Promise<RagFile> {
  const slot = await request('/api/v1/files', 'post', {
    body: {
      space_id: spaceId,
      name: file.name,
      content_type: file.type || 'application/octet-stream',
      size_bytes: file.size,
    },
  });
  const upload = await fetch(slot.upload_url, {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  });
  if (!upload.ok) throw new Error(`File upload failed (${upload.status}).`);
  return request('/api/v1/files/{file_id}/complete', 'post', {
    path: { file_id: slot.file_id },
    body: null,
  });
}

/**
 * Rename a workspace file (BE-RAG-006) — the only field of it the server lets
 * anyone change.
 *
 * The EXTENSION is the server's to decide, not ours: it accepts a matching
 * one, inherits the current one when the name carries none, and refuses a
 * different one with a 422. So this sends whatever the user typed and renders
 * back whatever came home — validating the extension here would either
 * duplicate a rule that can drift, or reject names the server would have
 * accepted. The response is a whole file row, so the caller replaces the one
 * it holds instead of patching a name into stale metadata.
 */
export async function renameRagFile(fileId: string, name: string): Promise<RagFile> {
  return request('/api/v1/files/{file_id}', 'patch', {
    path: { file_id: fileId },
    body: { name },
  });
}

export async function deleteRagFile(fileId: string): Promise<void> {
  await request('/api/v1/files/{file_id}', 'delete', { path: { file_id: fileId } });
}

/**
 * Index an uploaded file — **the only thing that starts ingestion.**
 *
 * Uploading used to be enough: the server registered a knowledge document for
 * every completed upload and a worker indexed it straight away. It no longer
 * does. So a file nobody indexes is a file the agent cannot answer from, and
 * this call is what a user's "فهرسة" press becomes.
 *
 * The argument is a FILE id, not a document id, and that is the whole
 * difference from `reindexRagDocuments` below: there is no document yet, this
 * call is what creates one. The server refuses a file whose upload has not
 * completed (404) and a file that already has a document (409) — both stay the
 * server's judgement rather than the panel's, which is why the button can be
 * shown on the strength of what the listing knows.
 */
export async function indexRagFile(fileId: string): Promise<KnowledgeDocument> {
  return request('/api/v1/knowledge/documents', 'post', {
    body: { file_id: fileId },
  });
}

/**
 * Rebuild the index for one or more documents (BE-RAG-007).
 *
 * The argument is DOCUMENT ids, not file ids, because a rebuild is an
 * operation on the knowledge document a file produced — a file that never
 * indexed has none, and `indexRagFile` above is what such a file needs.
 * `WorkspaceKnowledgeFile` already carries that document from the join, so the
 * caller has the id.
 *
 * The server destroys each old document before registering its replacement,
 * so **the file stops answering searches until the job finishes**. Since the
 * re-index button was removed, the one path that still reaches this is a
 * RETRY of a document whose indexing failed — where there is no working index
 * to lose, which is exactly why that retry needs no confirmation.
 */
export async function reindexRagDocuments(documentIds: string[]): Promise<RagReindexJob> {
  return request('/api/v1/knowledge/reindex', 'post', {
    body: { document_ids: documentIds },
  });
}

/** One job's live progress — every number in it is derived server-side from
 *  the documents, so polling this is polling the corpus itself. */
export async function getRagReindexJob(jobId: string): Promise<RagReindexJob> {
  return request('/api/v1/knowledge/reindex/{job_id}', 'get', { path: { job_id: jobId } });
}

/**
 * Stop a running rebuild (BE-RAG-008).
 *
 * Only the documents a worker has not started are stopped; one already being
 * indexed keeps its outcome, and the returned job shows it still running
 * rather than pretending otherwise. Cancelling does NOT bring back the index
 * that starting the job destroyed.
 */
export async function cancelRagReindexJob(jobId: string): Promise<RagReindexJob> {
  return request('/api/v1/knowledge/reindex/{job_id}/cancel', 'post', {
    path: { job_id: jobId },
    body: null,
  });
}

/**
 * The files one conversation's retrieval is PINNED to (BE-RAG-005).
 *
 * A pin NARROWS, it does not grant: every conversation in a space already sees
 * every file in that space, so pinning picks a subset of what is already
 * visible. With pins the agent answers only from those documents; with none it
 * answers from the whole space's corpus.
 *
 * These three take no `spaceId` — and must not. The space is derived from the
 * conversation server-side, and the server refuses a pin naming a file from
 * another space, so a `spaceId` here could only ever restate what the
 * conversation already determines, or contradict it (frontend plan §ف-٣).
 *
 * The backend returns references (`file_id`), never file metadata — the name,
 * size and index status belong to `GET /files` and are joined here by id,
 * exactly as `listWorkspaceKnowledgeFiles` already joins knowledge documents.
 */
export async function listPinnedFileIds(conversationId: string): Promise<string[]> {
  const page = await request('/api/v1/conversations/{conversation_id}/files', 'get', {
    path: { conversation_id: conversationId },
  });
  return page.data.map((pin) => pin.file_id);
}

export async function pinRagFile(conversationId: string, fileId: string): Promise<void> {
  await request('/api/v1/conversations/{conversation_id}/files', 'post', {
    path: { conversation_id: conversationId },
    body: { file_id: fileId },
  });
}

export async function unpinRagFile(conversationId: string, fileId: string): Promise<void> {
  await request('/api/v1/conversations/{conversation_id}/files/{file_id}', 'delete', {
    path: { conversation_id: conversationId, file_id: fileId },
  });
}
