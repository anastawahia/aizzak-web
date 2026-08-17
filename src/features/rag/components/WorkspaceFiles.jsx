import { useEffect, useRef, useState } from 'react';
import { Check, FileText, Loader2, Pencil, Pin, PinOff, RefreshCw, Trash2, Upload, X } from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import ConfirmModal from '../../../components/ConfirmModal';
import {
  cancelRagReindexJob,
  deleteRagFile,
  getRagReindexJob,
  pinRagFile,
  reindexRagDocuments,
  renameRagFile,
  SPACE_QUOTA_BYTES,
  unpinRagFile,
  uploadRagFile,
} from '../api';
import { formatBytes } from '../quota';
import SpaceQuotaBar from './SpaceQuotaBar';
import SummaryPanel from './SummaryPanel';

// How often a running job is re-read. The server derives every number from
// the documents themselves, so a poll is a read of the corpus — cheap, and
// always in agreement with what the file rows below it show.
const POLL_MS = 2000;

// Only a document that has finished can be rebuilt: the server refuses a
// `pending`/`indexing` one with a 409, because destroying a row a worker is
// mid-pipeline on would break its chunk write.
const REBUILDABLE = ['indexed', 'failed'];

function documentStatus(file, t) {
  if (!file.document) return t('بانتظار مستند المعرفة', 'Awaiting knowledge document');
  return file.document.status === 'ready'
    ? t('مفهرس', 'Indexed')
    : `${t('حالة المعرفة', 'Knowledge')}: ${file.document.status}`;
}

function reindexHint(file, t) {
  if (!file.document) {
    return t('لا مستند معرفة لهذا الملف بعد.', 'This file has no knowledge document yet.');
  }
  if (!REBUILDABLE.includes(file.document.status)) {
    return t('الفهرسة جارية بالفعل لهذا الملف.', 'This file is already being indexed.');
  }
  return t(
    'إعادة بناء الفهرس: لن يُجيب هذا الملف عن أي بحث حتى تنتهي المهمة.',
    'Rebuild the index: this file answers no search until the job finishes.',
  );
}

/**
 * A space's file panel.
 *
 * `bytesUsed` is the server's last answer for this space, passed down rather
 * than summed from `files`: the rows are one page of a listing and a local
 * total would also drift the moment another tab writes. Every mutation here
 * calls `onChanged`, which is what re-reads it (frontend plan §ف-٧).
 */
export default function WorkspaceFiles({
  spaceId,
  bytesUsed,
  files,
  onChanged,
  conversationId,
  pinnedFileIds,
  onPinsChanged,
}) {
  const { t } = useSettings();
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [pinning, setPinning] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [renameName, setRenameName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [job, setJob] = useState(null);
  const [confirmingReindex, setConfirmingReindex] = useState(null);
  const [cancellingJob, setCancellingJob] = useState(false);
  const [error, setError] = useState('');
  // The poll refreshes the file list too, because the document statuses those
  // rows render are the same ones the job's progress is derived from. Held in
  // a ref so a parent that rebuilds `onChanged` every render cannot restart
  // the interval before it ever fires.
  const changedRef = useRef(onChanged);
  useEffect(() => {
    changedRef.current = onChanged;
  }, [onChanged]);
  const jobId = job?.id ?? null;
  const jobRunning = job?.status === 'running';

  useEffect(() => {
    if (!jobId || !jobRunning) return undefined;
    let stopped = false;
    const timer = setInterval(async () => {
      try {
        const fresh = await getRagReindexJob(jobId);
        if (stopped) return;
        setJob(fresh);
        await changedRef.current();
      } catch (err) {
        if (stopped) return;
        // Stop polling rather than hammer a route that is failing; the job
        // itself keeps running server-side and the panel says so.
        setError(err?.response?.data?.detail || err.message);
        setJob(null);
      }
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [jobId, jobRunning]);
  // Pinning needs a conversation to pin INTO, so the controls only appear once
  // one is open. Without it the panel stays a plain file list — the honest
  // shape, rather than a toggle with nowhere to write.
  const pinned = new Set(pinnedFileIds ?? []);
  const canPin = Boolean(conversationId);

  const togglePin = async (file) => {
    if (!conversationId || pinning) return;
    setError('');
    setPinning(file.id);
    try {
      if (pinned.has(file.id)) await unpinRagFile(conversationId, file.id);
      else await pinRagFile(conversationId, file.id);
      await onPinsChanged?.();
    } catch (err) {
      setError(err?.response?.data?.detail || err.message);
    } finally {
      setPinning(null);
    }
  };

  const startRename = (file) => {
    setError('');
    setRenaming(file.id);
    // Prefilled with the WHOLE current name, extension included: the server
    // keeps a matching extension and inherits a missing one, so showing it is
    // the only way the field reflects what will actually be stored.
    setRenameName(file.name);
  };

  const submitRename = async (event) => {
    event.preventDefault();
    const fileId = renaming;
    const value = renameName.trim();
    if (!fileId || !value || savingName) return;
    setError('');
    setSavingName(true);
    try {
      await renameRagFile(fileId, value);
      setRenaming(null);
      await onChanged();
    } catch (err) {
      // A rejected extension (422) leaves the form OPEN with what was typed
      // still in it — the user has to change one word, and closing the field
      // would make them retype the rest to find that out.
      setError(err?.response?.data?.detail || err.message);
    } finally {
      setSavingName(false);
    }
  };

  const startReindex = async () => {
    const file = confirmingReindex;
    setConfirmingReindex(null);
    if (!file?.document) return;
    setError('');
    try {
      setJob(await reindexRagDocuments([file.document.id]));
      // Immediately, not on the first poll: the old document is already gone
      // server-side, and a row still claiming "Indexed" for two seconds would
      // be the one lie this whole feature is careful not to tell.
      await onChanged();
    } catch (err) {
      setError(err?.response?.data?.detail || err.message);
    }
  };

  const cancelJob = async () => {
    if (!jobId || cancellingJob) return;
    setError('');
    setCancellingJob(true);
    try {
      setJob(await cancelRagReindexJob(jobId));
      await onChanged();
    } catch (err) {
      setError(err?.response?.data?.detail || err.message);
    } finally {
      setCancellingJob(false);
    }
  };

  const upload = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError('');
    // A COURTESY, not a guard: the server checks the same thing under a lock
    // and answers 409 `spaces.quota_exceeded`, and it is the one that decides.
    // This exists only so a 900 MiB upload is refused before it is sent rather
    // than after (§ف-٧), and it names the overflow so the refusal is
    // actionable instead of a flat "no".
    const used = Math.max(0, Number(bytesUsed) || 0);
    if (used + file.size > SPACE_QUOTA_BYTES) {
      const over = used + file.size - SPACE_QUOTA_BYTES;
      setError(t(
        `لا تتّسع حصّة الوحدة لهذا الملف: يتجاوزها بـ${formatBytes(over)}. احذف ملفات أو استخدم وحدة أخرى.`,
        `This file does not fit the space quota — it exceeds it by ${formatBytes(over)}. Delete files or use another space.`,
      ));
      return;
    }
    setUploading(true);
    try {
      await uploadRagFile(spaceId, file);
      await onChanged();
    } catch (err) {
      setError(err?.response?.data?.detail || err.message);
    } finally {
      setUploading(false);
    }
  };

  const remove = async () => {
    const fileId = deleting;
    setDeleting(null);
    if (!fileId) return;
    setError('');
    try {
      await deleteRagFile(fileId);
      await onChanged();
    } catch (err) {
      setError(err?.response?.data?.detail || err.message);
    }
  };

  return (
    <div className="glass-panel rag-side-panel rag-files-panel rag-files-panel-static">
      <div className="rag-files-head">
        <h3 className="rag-panel-title"><FileText size={16} /> {t('ملفات الوحدة', 'Space files')}</h3>
        <span className="rag-panel-count">{files.length}</span>
      </div>

      {/* Above the list, not below it: the ceiling is what decides whether the
          upload button underneath will work at all. */}
      <SpaceQuotaBar bytesUsed={bytesUsed} />

      {/* Two separate facts, and users conflate them, so they are said
          separately. First: these files belong to the SPACE — one upload from
          any thread shows up in all of them. Second: a pin NARROWS what is
          already shared; it never grants access to anything (§ف-٦). */}
      <p className="rag-scope-note">
        {t('كل محادثات هذه الوحدة ترى هذه الملفات.', 'Every conversation in this space sees these files.')}
      </p>
      <p className="rag-scope-note">
        {!canPin
          ? t('افتح محادثة لتثبيت ملفات منها.', 'Open a conversation to pin files from it.')
          : pinned.size === 0
            ? t('بلا تثبيت: يجيب الوكيل من كل ملفات الوحدة. التثبيت اختياري ويضيّق النطاق فقط.', 'Nothing pinned: the agent answers from all of the space’s files. Pinning is optional and only narrows that.')
            : t(`تجيب هذه المحادثة من ${pinned.size} ملف مثبَّت فقط، من بين ملفات الوحدة.`, `This conversation answers only from ${pinned.size} pinned file(s), out of the space’s files.`)}
      </p>

      {error && <p className="rag-inline-error" role="alert">{error}</p>}
      <input ref={inputRef} type="file" hidden onChange={upload} />
      <button type="button" onClick={() => inputRef.current?.click()} disabled={uploading} className="btn btn-secondary rag-btn-center">
        {uploading ? <Loader2 size={16} className="spin" /> : <Upload size={16} />}
        {uploading ? t('جارٍ الرفع...', 'Uploading...') : t('رفع ملف', 'Upload file')}
      </button>

      {job && (
        <div className="rag-progress">
          <div>
            <span>
              {job.status === 'running'
                ? t('جارٍ إعادة الفهرسة', 'Re-indexing')
                : job.status === 'cancelled'
                  ? t('أُلغيت إعادة الفهرسة', 'Re-indexing cancelled')
                  : t('اكتملت إعادة الفهرسة', 'Re-indexing finished')}
              {' · '}
              {job.finished}/{job.total}
            </span>
            <span>{job.percent}%</span>
          </div>
          <div className="rag-progress-track"><span style={{ width: `${job.percent}%` }} /></div>
          <p className="rag-scope-note">
            {job.current_file_id
              ? t(
                  `الملف الجاري: ${files.find((file) => file.id === job.current_file_id)?.name ?? job.current_file_id}`,
                  `Current file: ${files.find((file) => file.id === job.current_file_id)?.name ?? job.current_file_id}`,
                )
              : job.status === 'cancelled'
                ? t(
                    'لم تُستأنف المستندات التي لم تبدأ، وهي الآن غير مفهرسة حتى تُعاد فهرستها.',
                    'The documents that had not started were dropped; they stay unindexed until re-indexed again.',
                  )
                : t('بانتظار العامل...', 'Waiting for a worker...')}
          </p>
          {job.status === 'running' ? (
            <button type="button" onClick={cancelJob} disabled={cancellingJob} className="btn btn-secondary rag-btn-center">
              {cancellingJob ? <Loader2 size={16} className="spin" /> : <X size={16} />}
              {t('إلغاء المهمة', 'Cancel job')}
            </button>
          ) : (
            <button type="button" onClick={() => setJob(null)} className="btn btn-secondary rag-btn-center">
              <Check size={16} /> {t('إخفاء', 'Dismiss')}
            </button>
          )}
        </div>
      )}

      <div className="rag-scroll-list rag-files-scroll">
        {files.length === 0 && <p className="rag-empty-hint">{t('لا توجد ملفات بعد.', 'No files yet.')}</p>}
        {files.map((file) => (
          <div key={file.id} className={`rag-file-row${pinned.has(file.id) ? ' pinned' : ''}`}>
            {/* `rag-rename-form` only, not `rag-file-rename-form`: the row it
                sits inside already supplies the padding and background that
                the legacy class (still used by the pre-migration page) adds
                for a form standing on its own. */}
            {renaming === file.id ? (
              <form onSubmit={submitRename} className="rag-rename-form">
                <input
                  autoFocus
                  className="input-field rag-rename-input"
                  value={renameName}
                  onChange={(event) => setRenameName(event.target.value)}
                  aria-label={t('اسم الملف', 'File name')}
                />
                <button className="rag-file-summary-btn" disabled={!renameName.trim() || savingName} title={t('حفظ', 'Save')}>
                  {savingName ? <Loader2 size={16} className="spin" /> : <Check size={16} />}
                </button>
                <button type="button" className="rag-file-summary-btn" onClick={() => setRenaming(null)} title={t('إلغاء', 'Cancel')}>
                  <X size={16} />
                </button>
              </form>
            ) : (<>
            <span className="rag-file-name" title={file.name}>{file.name}</span>
            <span className={`rag-file-badge ${file.document?.status === 'ready' ? 'indexed' : 'pending'}`}>
              {documentStatus(file, t)}
            </span>
            {canPin && (
              <button
                type="button"
                onClick={() => togglePin(file)}
                disabled={pinning !== null}
                title={pinned.has(file.id)
                  ? t('إلغاء التثبيت: تعود المحادثة للإجابة من كل ملفات الوحدة', 'Unpin: the conversation goes back to answering from all of the space’s files')
                  : t('تثبيت: تجيب هذه المحادثة من المثبَّت وحده', 'Pin: this conversation answers from pinned files only')}
                className="rag-file-summary-btn"
              >
                {pinning === file.id
                  ? <Loader2 size={16} className="spin" />
                  : pinned.has(file.id) ? <PinOff size={16} /> : <Pin size={16} />}
              </button>
            )}
            <button type="button" onClick={() => startRename(file)} title={t('إعادة تسمية الملف (الامتداد ثابت)', 'Rename file (the extension is fixed)')} className="rag-file-summary-btn">
              <Pencil size={16} />
            </button>
            <button
              type="button"
              onClick={() => setConfirmingReindex(file)}
              disabled={jobRunning || !REBUILDABLE.includes(file.document?.status)}
              title={reindexHint(file, t)}
              className="rag-file-summary-btn"
            >
              <RefreshCw size={16} />
            </button>
            <button type="button" onClick={() => setDeleting(file.id)} title={t('حذف الملف', 'Delete file')} className="rag-file-summary-btn">
              <Trash2 size={16} />
            </button>
            </>)}
          </div>
        ))}
      </div>

      {/* The joined rows, not the raw files: the panel needs each file's
          knowledge document to know which are summarisable and to name the
          document a build actually targets. */}
      <SummaryPanel files={files} />

      <ConfirmModal
        open={deleting !== null}
        danger
        title={t('حذف الملف', 'Delete file')}
        message={t('سيُحذف الملف من هذه الوحدة، فلا تعود أي محادثة فيها تجيب منه. لا يمكن التراجع عن هذا الإجراء.', 'This removes the file from this space, so no conversation in it answers from the file any more. This action cannot be undone.')}
        confirmLabel={t('حذف', 'Delete')}
        cancelLabel={t('إلغاء', 'Cancel')}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />

      {/* Confirmed rather than fired on one click, because the destruction is
          real and immediate: the old index is deleted BEFORE the new one is
          built, so the file goes quiet the moment this is accepted. */}
      <ConfirmModal
        open={confirmingReindex !== null}
        danger
        title={t('إعادة فهرسة الملف', 'Re-index file')}
        message={t(
          'سيُحذف فهرس هذا الملف ويُبنى من جديد. لن يُجيب الملف عن أي بحث حتى تنتهي المهمة، وإلغاؤها يتركه غير مفهرس.',
          'This deletes the file’s index and rebuilds it. The file answers no search until the job finishes, and cancelling leaves it unindexed.',
        )}
        confirmLabel={t('إعادة الفهرسة', 'Re-index')}
        cancelLabel={t('إلغاء', 'Cancel')}
        onConfirm={startReindex}
        onCancel={() => setConfirmingReindex(null)}
      />
    </div>
  );
}
