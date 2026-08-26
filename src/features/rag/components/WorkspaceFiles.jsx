import { useEffect, useRef, useState } from 'react';
import { Check, Database, FileText, Loader2, Pencil, Pin, PinOff, Trash2, Upload, X } from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import ConfirmModal from '../../../components/ConfirmModal';
import {
  cancelRagReindexJob,
  deleteRagFile,
  getRagReindexJob,
  indexRagFile,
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

// How often work in flight is re-read. The server derives every number from
// the documents themselves, so a poll is a read of the corpus — cheap, and
// always in agreement with what the file rows below it show.
const POLL_MS = 2000;

// The panel stops polling after this many idle-but-unfinished rounds (~2
// minutes). A document stays `pending` for as long as no worker picks it up,
// and a knowledge worker that is down would otherwise have this panel asking
// forever, for a whole session, about something no answer is coming for.
const MAX_POLLS = 60;

// A document's lifecycle is one-way `pending → indexing → (indexed | failed)`.
// The first two mean a worker owes this file an answer; the last two are the
// server's final word.
const IN_FLIGHT = ['pending', 'indexing'];

/**
 * What the "فهرسة" button does for this file, or why it cannot.
 *
 * ONE control covers every state, because from where the user stands there is
 * one question — "is this file searchable?" — and one act that changes the
 * answer. The two server calls behind it are an implementation detail of that
 * act: a file with no document has never been indexed and needs one created;
 * a `failed` document has to be replaced rather than resumed (the index it
 * would have had was never built), which is what `reindex` is for.
 *
 * There is deliberately NO action for an `indexed` file. Re-indexing a working
 * index was a button here once; it destroyed that index up front to rebuild
 * it, which meant one stray click made a file stop answering for as long as
 * the job took. Nothing about a file changes after it is indexed — its bytes
 * are immutable and a rename touches no chunk — so the operation could only
 * ever cost something.
 */
function indexAction(file) {
  if (!file.document) return 'index';
  if (file.document.status === 'failed') return 'retry';
  return null;
}

function documentStatus(file, t) {
  if (!file.document) return t('غير مفهرس', 'Not indexed');
  switch (file.document.status) {
    case 'indexed':
      return t('مفهرس', 'Indexed');
    case 'indexing':
      return t('جارٍ الفهرسة', 'Indexing');
    case 'pending':
      return t('في الانتظار', 'Queued');
    case 'failed':
      return t('فشلت الفهرسة', 'Indexing failed');
    default:
      return `${t('حالة المعرفة', 'Knowledge')}: ${file.document.status}`;
  }
}

function documentStatusClass(file) {
  if (!file.document) return 'unindexed';
  if (file.document.status === 'indexed') return 'indexed';
  if (file.document.status === 'failed') return 'failed';
  return 'pending';
}

function indexHint(file, t) {
  switch (indexAction(file)) {
    case 'index':
      return t(
        'فهرسة الملف: لا يُجيب الوكيل من هذا الملف قبل فهرسته.',
        'Index this file: the agent answers nothing from it until it is indexed.',
      );
    case 'retry':
      return t(
        'أعِد المحاولة: فشلت فهرسة هذا الملف، ولا فهرس قائم يُفقَد.',
        'Try again: indexing this file failed, and there is no working index to lose.',
      );
    default:
      return file.document?.status === 'indexed'
        ? t('هذا الملف مفهرس بالفعل.', 'This file is already indexed.')
        : t('الفهرسة جارية بالفعل لهذا الملف.', 'This file is already being indexed.');
  }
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
  open = false,
  onClose,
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
  const [indexing, setIndexing] = useState(null);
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

  // The SECOND poll, and it is not the job's: a plain first indexing produces
  // no job at all — just a `pending` document a worker will pick up — so
  // without this the row would sit on "في الانتظار" until the user reloaded
  // the page, and the feature would look broken at exactly the moment it is
  // working. It re-reads the listing while any document is `pending` or
  // `indexing`.
  //
  // During a RETRY both polls run, since that path has a job as well as a
  // pending document. They are the same read at the same interval, so the cost
  // is one extra request every two seconds for as long as one retry is in
  // flight — and the alternative, suppressing this one whenever a job exists,
  // would make the common case depend on the rare one.
  const inFlightCount = files.filter((file) => IN_FLIGHT.includes(file.document?.status)).length;
  useEffect(() => {
    if (inFlightCount === 0) return undefined;
    let stopped = false;
    let rounds = 0;
    const timer = setInterval(async () => {
      // A ceiling rather than an unbounded watch: a document nobody is
      // consuming stays `pending` forever, and this panel is often left open
      // for a whole session. The row keeps showing the true status when the
      // polling stops — it just stops asking.
      if (rounds >= MAX_POLLS) {
        clearInterval(timer);
        return;
      }
      rounds += 1;
      try {
        await changedRef.current();
      } catch {
        // Silent, deliberately: this poll is a background refresh nobody
        // asked for, and an error banner over it would blame the user's last
        // action for a failure that has nothing to do with it. The row keeps
        // showing what it last knew.
        clearInterval(timer);
      }
      if (stopped) clearInterval(timer);
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [inFlightCount]);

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

  /**
   * The button. One handler, because it is one act — see `indexAction`.
   *
   * Neither branch confirms first. The old re-index button did, and had to:
   * it destroyed a working index before rebuilding it, so a stray click cost
   * the user a file that answered nothing for the length of the job. Neither
   * of these can take anything away — one creates an index that does not
   * exist, the other replaces one that failed to build — so a confirmation
   * would be a dialog that only ever asks "are you sure you want the thing
   * you just pressed?".
   */
  const startIndexing = async (file) => {
    const action = indexAction(file);
    if (!action || indexing) return;
    setError('');
    setIndexing(file.id);
    try {
      if (action === 'retry') setJob(await reindexRagDocuments([file.document.id]));
      else await indexRagFile(file.id);
      // Immediately, not on the first poll: the row must stop saying "not
      // indexed" the moment the server has accepted the work, or the user
      // presses again believing nothing happened.
      await onChanged();
    } catch (err) {
      setError(err?.response?.data?.detail || err.message);
    } finally {
      setIndexing(null);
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
    <aside className={`glass-panel rag-side-panel rag-files-panel rag-files-panel-static${open ? ' open' : ''}`}>
      <div className="rag-files-head">
        <div className="rag-files-title">
          <h3 className="rag-panel-title"><FileText size={16} /> {t('ملفات الوحدة', 'Space files')}</h3>
          <span className="rag-panel-count">{files.length}</span>
        </div>
        <button type="button" className="btn btn-secondary rag-sidebar-close" onClick={onClose} aria-label={t('إغلاق الملفات', 'Close files')}>
          <X size={17} />
        </button>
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
      {/* The third sentence, and it is new: the panel used to be able to stay
          silent about indexing because uploading did it. Now a file can sit
          here, visible and named and counted against the quota, and answer
          nothing — so the one thing a user must be told is what the button
          beside each row is for. */}
      <p className="rag-scope-note">
        {t(
          'الرفع لا يفهرس: اضغط زر الفهرسة بجانب الملف ليصير قابلاً للبحث.',
          'Uploading does not index: press the index button beside a file to make it searchable.',
        )}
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
              {/* "الفهرسة", not "إعادة الفهرسة": the only thing that opens
                  this panel now is a retry of a document whose indexing
                  failed, and calling that a RE-index would tell the user
                  something is being rebuilt when nothing was ever built. */}
              {job.status === 'running'
                ? t('جارٍ الفهرسة', 'Indexing')
                : job.status === 'cancelled'
                  ? t('أُلغيت الفهرسة', 'Indexing cancelled')
                  : t('اكتملت الفهرسة', 'Indexing finished')}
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
                    'لم تُستأنف المستندات التي لم تبدأ، وهي الآن غير مفهرسة حتى تُفهرس من جديد.',
                    'The documents that had not started were dropped; they stay unindexed until indexed again.',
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
        {files.map((file) => {
          const action = indexAction(file);
          return (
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
            <div className="rag-file-main">
              <span className="rag-file-name" title={file.name}>{file.name}</span>
            {/* `indexed`, the server's own word for a finished document. The
                badge asked for `ready` until manual indexing landed — a status
                this API never emits — so every file read as "not indexed",
                which nobody noticed while nothing depended on the answer. The
                button next to it does. */}
              <span className={`rag-file-badge ${documentStatusClass(file)}`}>
                {documentStatus(file, t)}
              </span>
            </div>

            {action && (
              <button
                type="button"
                onClick={() => startIndexing(file)}
                disabled={indexing !== null || jobRunning}
                title={indexHint(file, t)}
                className={`rag-index-file-btn${action === 'retry' ? ' retry' : ''}`}
              >
                {indexing === file.id ? <Loader2 size={16} className="spin" /> : <Database size={16} />}
                <span>{action === 'retry' ? t('إعادة محاولة الفهرسة', 'Retry indexing') : t('فهرسة الملف', 'Index file')}</span>
              </button>
            )}

            <div className="rag-file-tools">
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
              <button type="button" onClick={() => setDeleting(file.id)} title={t('حذف الملف', 'Delete file')} className="rag-file-summary-btn danger">
                <Trash2 size={16} />
              </button>
            </div>
            </>)}
          </div>
          );
        })}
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

      {/* The re-index confirmation that stood here is gone with the button it
          guarded. It existed because that operation destroyed a working index
          up front; nothing the panel can start does that any more. */}
    </aside>
  );
}
