import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Download, Eye, FileText, Languages, Loader2, Play, Square, Trash2,
} from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import ConfirmModal from '../../../components/ConfirmModal';
import {
  buildSummary,
  cancelSummaryJob,
  deleteSummary,
  downloadBlob,
  exportSummary,
  getSummary,
  getSummaryJob,
  isSummaryJobFinished,
} from '../api';

const POLL_MS = 2000;

/**
 * Document summaries — BE-RAG-009/010/011/012.
 *
 * The panel is built around one fact about the contract: a summary is keyed
 * on `(document, kind, lang)`, and there is no fallback between keys. So the
 * three selectors ARE the address of what is being shown, and changing any of
 * them clears the result rather than leaving the previous summary on screen
 * under a heading that no longer describes it.
 *
 * **"Summarise" and "rebuild" are one button, because the contract has one
 * verb.** `POST` always builds; reading what is stored is `GET`, which is what
 * "Show saved" does. A `force` flag would have been a route wearing a
 * boolean's clothes.
 *
 * Only INDEXED files can be summarised, and the picker says so rather than
 * offering every file and failing on click: the summariser reads the chunks
 * indexing produced, and a document that never indexed has none.
 */
export default function SummaryPanel({ files = [] }) {
  const { t, lang: uiLang } = useSettings();

  const [documentId, setDocumentId] = useState('');
  const [kind, setKind] = useState('full');
  const [sumLang, setSumLang] = useState('auto');
  const [format, setFormat] = useState('pdf');

  const [summary, setSummary] = useState(null);
  const [job, setJob] = useState(null);
  const [status, setStatus] = useState('');
  const [statusError, setStatusError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const pollRef = useRef(null);

  const say = useCallback((message, isError = false) => {
    setStatus(message);
    setStatusError(isError);
  }, []);

  // Only files whose knowledge document reached `indexed` have chunk text for
  // the summariser to read. Every other status — pending, indexing, failed —
  // is a file with nothing to summarise yet, and offering it would produce a
  // 409 the user cannot act on.
  const summarisable = useMemo(
    () => files.filter((file) => file.document?.status === 'indexed' && file.document?.id),
    [files],
  );

  // The selection is DERIVED rather than synchronised, and that is what keeps
  // it correct as files come and go: a document that was re-indexed has a NEW
  // id, so the id held in state can stop existing at any moment. Falling back
  // to the first summarisable file makes the stale id simply not match,
  // instead of needing an effect to notice and write over it — which would be
  // a render that fixes the previous render.
  const selected = useMemo(
    () => summarisable.find((file) => file.document.id === documentId) ?? summarisable[0] ?? null,
    [summarisable, documentId],
  );
  const activeDocumentId = selected?.document.id ?? '';

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  useEffect(() => stopPolling, [stopPolling]);

  /**
   * Changing any part of the key clears the result.
   *
   * Done in the CHANGE HANDLER rather than in an effect watching the three
   * values: what is on screen stops being the answer at the moment the user
   * changes the question, which is an event, not a state to synchronise. An
   * effect would reach the same place one render later — after a frame in
   * which the old summary sits under the new heading.
   */
  const changeKey = useCallback((apply) => {
    setSummary(null);
    setStatus('');
    apply();
  }, []);

  const finish = useCallback((finished) => {
    stopPolling();
    setBusy(false);
    setJob(finished);

    if (finished.status === 'succeeded') {
      say(t('اكتمل الملخص.', 'Summary ready.'));
      getSummary(finished.document_id, finished.kind, finished.lang)
        .then((built) => setSummary(built))
        .catch((error) => say(errorText(error), true));
      return;
    }
    // `error` carries the server's own sentence — "no indexed text",
    // "cancelled" — written for this reader rather than for a log.
    say(finished.error || t('انتهت المهمة دون ملخص.', 'The build ended without a summary.'), true);
  }, [say, stopPolling, t]);

  const poll = useCallback((jobId) => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      try {
        const next = await getSummaryJob(jobId);
        setJob(next);
        if (isSummaryJobFinished(next)) finish(next);
      } catch (error) {
        stopPolling();
        setBusy(false);
        say(errorText(error), true);
      }
    }, POLL_MS);
  }, [finish, say, stopPolling]);

  const handleBuild = async () => {
    if (!activeDocumentId) return;
    setSummary(null);
    setBusy(true);
    say(t('يجري بناء الملخص…', 'Building the summary…'));
    try {
      const started = await buildSummary(activeDocumentId, kind, sumLang);
      setJob(started);
      if (isSummaryJobFinished(started)) {
        finish(started);
        return;
      }
      poll(started.id);
    } catch (error) {
      setBusy(false);
      say(errorText(error), true);
    }
  };

  const handleCancel = async () => {
    if (!job) return;
    try {
      say(t('يجري الإيقاف…', 'Stopping…'));
      const cancelled = await cancelSummaryJob(job.id);
      finish(cancelled);
    } catch (error) {
      say(errorText(error), true);
    }
  };

  const handleShow = async () => {
    if (!activeDocumentId) return;
    try {
      const stored = await getSummary(activeDocumentId, kind, sumLang);
      setSummary(stored);
      say(stored
        ? t('يُعرض الملخص المحفوظ.', 'Showing the saved summary.')
        : t('لا يوجد ملخص محفوظ بهذه الخيارات بعد.', 'Nothing is saved for these options yet.'), !stored);
    } catch (error) {
      say(errorText(error), true);
    }
  };

  const handleDelete = async () => {
    setConfirmingDelete(false);
    try {
      const deleted = await deleteSummary(activeDocumentId, kind, sumLang);
      setSummary(null);
      say(deleted
        ? t('حُذف الملخص.', 'Summary deleted.')
        : t('لم يكن هناك ملخص محفوظ لحذفه.', 'There was nothing saved to delete.'));
    } catch (error) {
      say(errorText(error), true);
    }
  };

  const handleExport = async () => {
    if (!summary) return;
    setExporting(true);
    try {
      const name = selected?.name ?? 'summary';
      const blob = await exportSummary(activeDocumentId, kind, sumLang, format, name);
      downloadBlob(blob, `${stripExtension(name)}.${format}`);
      say(`${t('تم التصدير', 'Exported')} ${format.toUpperCase()}`);
    } catch (error) {
      say(await blobErrorText(error), true);
    } finally {
      setExporting(false);
    }
  };

  const running = busy && job && !isSummaryJobFinished(job);

  return (
    <section className="rag-summary-panel" aria-label={t('الملخصات', 'Summaries')}>
      <div className="rag-summary-head">
        <h4><FileText size={15} /> {t('الملخصات', 'Summaries')}</h4>
      </div>

      {summarisable.length === 0 ? (
        <p className="rag-scope-note">
          {t(
            'التلخيص يقرأ نصّ الملف المفهرس، فلا يظهر هنا إلا ما اكتملت فهرسته.',
            'Summarising reads a file’s indexed text, so only files that finished indexing appear here.',
          )}
        </p>
      ) : (
        <>
          <p className="rag-scope-note">
            {t(
              'الملخص محفوظ لكل (ملف · نوع · لغة) على حدة، ويُتلَف إذا أُعيدت فهرسة الملف — لأنه يصف نصًّا تغيّر.',
              'A summary is saved per (file · kind · language), and is destroyed if the file is re-indexed — because it describes text that changed.',
            )}
          </p>

          <div className="rag-summary-controls">
            <label>
              <FileText size={15} />
              <select
                value={activeDocumentId}
                onChange={(event) => changeKey(() => setDocumentId(event.target.value))}
                disabled={running}
                aria-label={t('الملف', 'File')}
              >
                {summarisable.map((file) => (
                  <option key={file.document.id} value={file.document.id}>{file.name}</option>
                ))}
              </select>
            </label>
            <label>
              <select
                value={kind}
                onChange={(event) => changeKey(() => setKind(event.target.value))}
                disabled={running}
                aria-label={t('نوع الملخص', 'Summary kind')}
              >
                <option value="full">{t('ملخص كامل', 'Full summary')}</option>
                <option value="overview">{t('نظرة سريعة', 'Quick overview')}</option>
              </select>
            </label>
            <label>
              <Languages size={15} />
              <select
                value={sumLang}
                onChange={(event) => changeKey(() => setSumLang(event.target.value))}
                disabled={running}
                aria-label={t('لغة الملخص', 'Summary language')}
              >
                <option value="auto">{t('لغة المستند', 'Document’s language')}</option>
                <option value="ar">{t('العربية', 'Arabic')}</option>
                <option value="en">{t('الإنجليزية', 'English')}</option>
              </select>
            </label>
          </div>

          <div className="rag-summary-controls">
            <button type="button" onClick={handleBuild} disabled={running || !activeDocumentId} className="btn btn-primary">
              {running ? <Loader2 size={15} className="spin" /> : <Play size={15} />}
              {t('تلخيص', 'Summarise')}
            </button>
            <button type="button" onClick={handleCancel} disabled={!running} className="btn btn-secondary">
              <Square size={15} /> {t('إيقاف', 'Stop')}
            </button>
            <button type="button" onClick={handleShow} disabled={running || !activeDocumentId} className="btn btn-secondary">
              <Eye size={15} /> {t('عرض المحفوظ', 'Show saved')}
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              disabled={running || !activeDocumentId}
              className="btn btn-secondary"
            >
              <Trash2 size={15} /> {t('حذف', 'Delete')}
            </button>
          </div>

          {running && (
            <div className="rag-progress">
              <div>
                <span>
                  {kind === 'overview'
                    ? t('يقرأ بداية المستند…', 'Reading the document’s opening…')
                    : t('يقرأ المستند مقطعًا مقطعًا…', 'Reading the document chunk by chunk…')}
                  {job.total_chunks > 0 && ` · ${job.done_chunks}/${job.total_chunks}`}
                </span>
                <span>{job.percent}%</span>
              </div>
              <div className="rag-progress-track"><span style={{ width: `${job.percent}%` }} /></div>
              <p className="rag-scope-note">
                {t(
                  'الإيقاف يُحترَم بين المقاطع، لا داخل النداء الجاري — فالنداء الذي بدأ يُدفَع ثمنه.',
                  'Stopping is honoured between chunks, not mid-call — the request already in flight is paid for.',
                )}
              </p>
            </div>
          )}

          {status && <div className={`rag-status ${statusError ? 'error' : ''}`}>{status}</div>}

          {summary && (
            <div className="rag-result-shell">
              <div className="rag-result-header">
                <div>
                  <span>{selected?.name}</span>
                  <h3>
                    {summary.kind === 'overview' ? t('نظرة سريعة', 'Quick overview') : t('ملخص كامل', 'Full summary')}
                  </h3>
                </div>
                <div className="rag-export">
                  <select value={format} onChange={(event) => setFormat(event.target.value)}>
                    <option value="pdf">PDF</option>
                    <option value="docx">Word</option>
                  </select>
                  <button type="button" onClick={handleExport} disabled={exporting} className="btn btn-secondary">
                    {exporting ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
                    {t('تصدير', 'Export')}
                  </button>
                </div>
              </div>

              {summary.truncated && (
                <p className="rag-scope-note">
                  {t(
                    `هذا ملخص لأوّل ${summary.source_chunks} مقطعًا من المستند، لا للمستند كاملًا.`,
                    `This summarises the first ${summary.source_chunks} chunks of the document, not all of it.`,
                  )}
                </p>
              )}

              <div className="markdown-body rag-result-body" dir={uiLang === 'ar' ? 'rtl' : 'ltr'}>
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {summary.text || t('(ملخص فارغ)', '(empty summary)')}
                </ReactMarkdown>
              </div>

              <p className="rag-scope-note">{t('كُتب بواسطة', 'Written by')} {summary.model}</p>
            </div>
          )}
        </>
      )}

      <ConfirmModal
        open={confirmingDelete}
        danger
        title={t('حذف الملخص', 'Delete summary')}
        message={t(
          'يُحذف الملخص المحفوظ بهذه الخيارات وحده. الملف وفهرسه لا يتغيّران، ويمكن بناء الملخص من جديد.',
          'This deletes only the summary saved under these options. The file and its index are untouched, and the summary can be built again.',
        )}
        confirmLabel={t('حذف', 'Delete')}
        cancelLabel={t('إلغاء', 'Cancel')}
        onConfirm={handleDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    </section>
  );
}

function stripExtension(name) {
  return name.replace(/\.[^.]+$/, '') || 'summary';
}

function errorText(error) {
  return error?.response?.data?.detail || error?.message || String(error);
}

/**
 * An export failure arrives as a Blob, not JSON: the request asked for one,
 * so axios wrapped the problem document in it too. Reading it back is the
 * only way the user learns why the download failed rather than seeing
 * "Request failed with status code 404".
 */
async function blobErrorText(error) {
  const body = error?.response?.data;
  if (body instanceof Blob) {
    try {
      return JSON.parse(await body.text()).detail ?? errorText(error);
    } catch {
      return errorText(error);
    }
  }
  return errorText(error);
}
