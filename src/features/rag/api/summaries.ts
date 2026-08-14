import { http, request } from '../../../api/http';
import type { RagSummary, RagSummaryJob, SummaryKind, SummaryLang } from './types';

/**
 * Document summaries — BE-RAG-009/010/011/012.
 *
 * A summary is keyed on `(document_id, kind, lang)`, and there is **no
 * fallback between keys**: asking for the Arabic overview never yields the
 * English full text. All three are sent on every read for that reason.
 *
 * It is keyed on the DOCUMENT rather than the file, which matters here
 * because re-indexing destroys the document — and its summaries with it.
 * That is the point: a summary describes text, and a rebuild happens
 * precisely because that text may now parse differently. So a file that was
 * re-indexed has no summary until one is built again, and `getSummary`
 * answers 404 rather than serving a description of a corpus that is gone.
 */

/**
 * Build (or rebuild) a summary — always 202 with the queued job.
 *
 * **There is no `force`.** Reading the stored summary is `getSummary`;
 * building one is this. So "summarise" and "rebuild" are the same call, and
 * its price is real: a `full` summary maps over the whole document, which is
 * the most expensive request this API serves. An `overview` reads only the
 * document's opening chunks.
 *
 * A build already queued or running for this exact key answers **409** naming
 * that job, rather than starting a second one that would race the first.
 */
export async function buildSummary(
  documentId: string,
  kind: SummaryKind,
  lang: SummaryLang,
): Promise<RagSummaryJob> {
  return request('/api/v1/knowledge/documents/{document_id}/summary', 'post', {
    path: { document_id: documentId },
    body: { kind, lang },
  });
}

/**
 * The stored summary under this exact key.
 *
 * **404 is a normal answer**, not an error to surface: it means nothing has
 * been built for this document in this kind and language yet. Callers get
 * `null` so they can say so instead of showing a failure.
 */
export async function getSummary(
  documentId: string,
  kind: SummaryKind,
  lang: SummaryLang,
): Promise<RagSummary | null> {
  try {
    return await request('/api/v1/knowledge/documents/{document_id}/summary', 'get', {
      path: { document_id: documentId },
      query: { kind, lang },
    });
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

/**
 * Discard one stored summary. Idempotent: `false` means there was nothing
 * saved under that key, which is a success and not a 404 — the caller asked
 * for a state and that state now holds.
 */
export async function deleteSummary(
  documentId: string,
  kind: SummaryKind,
  lang: SummaryLang,
): Promise<boolean> {
  const result = await request('/api/v1/knowledge/documents/{document_id}/summary', 'delete', {
    path: { document_id: documentId },
    query: { kind, lang },
  });
  return result.deleted;
}

/**
 * One build's progress.
 *
 * Unlike a re-index job, every number here is stored on the row rather than
 * derived — a summary has no second witness in the corpus to derive it from
 * until it exists. `percent` is the server's, not ours to compute: a
 * succeeded job is 100 even though the reduce step it just finished was never
 * counted in `total_chunks`.
 */
export async function getSummaryJob(jobId: string): Promise<RagSummaryJob> {
  return request('/api/v1/knowledge/summary-jobs/{job_id}', 'get', { path: { job_id: jobId } });
}

/**
 * Stop a build.
 *
 * Cancellation here is **cooperative**, unlike a re-index's: the server
 * stamps the row and the worker re-reads it between map steps. A build still
 * queued stops for free; one already running stops at the next step boundary,
 * so the provider call already in flight is paid for. The response says
 * `cancelled` the moment the decision is recorded — which is why the UI can
 * report it immediately without claiming the work has stopped.
 *
 * A previously stored summary is untouched: this abandons the build, not the
 * artefact of the one before it.
 */
export async function cancelSummaryJob(jobId: string): Promise<RagSummaryJob> {
  return request('/api/v1/knowledge/summary-jobs/{job_id}/cancel', 'post', {
    path: { job_id: jobId },
    body: null,
  });
}

/**
 * Download the stored summary as a PDF or DOCX (BE-RAG-012).
 *
 * A plain GET returning bytes — there is no export job to poll. Every summary
 * is small by contract (the pipeline caps its reduce step), so the render
 * finishes inside the request.
 *
 * `filename` is the SOURCE file's name, sent so the saved document is
 * recognisable and so the exported page can be headed with it. The server
 * rejects rather than repairs a name carrying a path separator or a control
 * character, falling back to `summary`.
 *
 * This goes through the raw axios instance rather than the typed `request`
 * helper: the generated contract types this response as binary, and the
 * helper's job is to hand back parsed JSON. A blob is what the browser needs
 * to save a file.
 */
export async function exportSummary(
  documentId: string,
  kind: SummaryKind,
  lang: SummaryLang,
  format: 'pdf' | 'docx',
  filename: string,
): Promise<Blob> {
  const response = await http.request<Blob>({
    url: `/api/v1/knowledge/documents/${encodeURIComponent(documentId)}/summary/export`,
    method: 'get',
    params: { kind, lang, format, filename },
    responseType: 'blob',
  });
  return response.data;
}

/**
 * Save a blob under a name, through the browser's own download path.
 *
 * The object URL is revoked immediately after the click: it pins the blob in
 * memory until it is, and a user exporting a dozen summaries in one session
 * would otherwise hold every one of them.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function isNotFound(error: unknown): boolean {
  return (
    typeof error === 'object'
    && error !== null
    && (error as { response?: { status?: number } }).response?.status === 404
  );
}
