import { useState } from 'react';
import { Check, MessagesSquare, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import ConfirmModal from '../../../components/ConfirmModal';
import { createRagConversation, deleteRagConversation, renameRagConversation } from '../api';
import RagModelNotice from './RagModelNotice';
import RagModelPicker from './RagModelPicker';

/**
 * The left column of a space: its conversations, and the create/rename/delete
 * controls over them.
 *
 * The logic is `RagHome`'s, moved here rather than rewritten — it was already
 * in service — and re-pointed at ONE space. The list itself is a prop: the
 * space owns the single fetch that produced it (`SpaceView`), so the panel
 * never issues a read of its own and two columns cannot disagree about which
 * threads exist.
 *
 * Each write reports through its OWN callback rather than one general
 * "something changed", because the parent's response to each is different: a
 * create navigates, a rename patches one row, and a delete has to decide where
 * to land only when the thread that went away was the one on screen — a
 * decision this panel cannot make, since it does not know what the middle
 * column is showing.
 */
export default function ConversationsPanel({
  spaceId,
  conversations,
  conversationId,
  conversation,
  onSelect,
  onCreated,
  onRenamed,
  onDeleted,
  onConversationChanged,
  onError,
  open = false,
  onClose,
}) {
  const { t } = useSettings();
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [renaming, setRenaming] = useState(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [deleting, setDeleting] = useState(null);

  const fail = (err) => onError(err?.response?.data?.detail || err.message);

  const create = async (event) => {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title || submitting) return;
    onError('');
    setSubmitting(true);
    try {
      const next = await createRagConversation(spaceId, title);
      setCreating(false);
      await onCreated(next);
    } catch (err) { fail(err); }
    finally { setSubmitting(false); }
  };

  // The row is the navigation target, so each control inside it stops the
  // click before it opens the conversation.
  const startRename = (event, item) => {
    event.stopPropagation();
    onError('');
    setRenaming(item.id);
    setRenameTitle(item.title || '');
  };

  const submitRename = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    const id = renaming;
    setRenaming(null);
    if (!id) return;
    onError('');
    try { onRenamed(await renameRagConversation(id, renameTitle)); }
    catch (err) { fail(err); }
  };

  const remove = async () => {
    const id = deleting;
    setDeleting(null);
    if (!id) return;
    onError('');
    try {
      await deleteRagConversation(id);
      await onDeleted(id);
    } catch (err) { fail(err); }
  };

  return (
    <aside className={`glass-panel rag-side-panel rag-conv-panel rag-conv-panel-static${open ? ' open' : ''}`}>
      <button type="button" className="btn btn-secondary rag-sidebar-close" onClick={onClose} aria-label={t('إغلاق المحادثات', 'Close conversations')}>
        <X size={17} />
      </button>
      {creating ? (
        <form onSubmit={create} className="rag-create-form">
          <label className="input-label rag-label-sm">{t('اسم المحادثة', 'Conversation name')}</label>
          <input
            autoFocus
            className="input-field rag-create-input"
            value={newTitle}
            onChange={(event) => setNewTitle(event.target.value)}
          />
          <div className="rag-btn-row">
            <button className="btn btn-primary" disabled={!newTitle.trim() || submitting}>
              <Check size={15} />{t('إنشاء', 'Create')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setCreating(false)}>
              {t('إلغاء', 'Cancel')}
            </button>
          </div>
          <RagModelNotice />
        </form>
      ) : (
        <button
          type="button"
          className="btn btn-primary rag-btn-center"
          onClick={() => { setNewTitle(''); setCreating(true); }}
        >
          <Plus size={16} />{t('محادثة جديدة', 'New conversation')}
        </button>
      )}

      <RagModelPicker conversation={conversation} onChanged={onConversationChanged} />
      <div className="rag-panel-divider" />
      <div className="rag-conv-listhead">
        <MessagesSquare size={16} />
        <h3 className="rag-panel-title">{t('محادثات الوحدة', 'Space conversations')}</h3>
        <span className="rag-panel-count">{conversations.length}</span>
      </div>

      <div className="rag-scroll-list rag-conv-scroll">
        {conversations.length === 0 && (
          <p className="rag-empty-hint">{t('لا توجد محادثات. ابدأ محادثة جديدة.', 'No conversations. Start a new one.')}</p>
        )}
        {conversations.map((item) => (
          <div
            key={item.id}
            className={`rag-conv-row${item.id === conversationId ? ' active' : ''}`}
            onClick={() => renaming !== item.id && item.id !== conversationId && onSelect(item.id)}
          >
            {renaming === item.id ? (
              <form onSubmit={submitRename} className="rag-rename-form" onClick={(event) => event.stopPropagation()}>
                <input
                  autoFocus
                  className="input-field rag-rename-input"
                  value={renameTitle}
                  onChange={(event) => setRenameTitle(event.target.value)}
                  aria-label={t('اسم المحادثة', 'Conversation name')}
                />
                <button className="rag-file-summary-btn" title={t('حفظ', 'Save')}><Check size={15} /></button>
                <button type="button" className="rag-file-summary-btn" onClick={() => setRenaming(null)} title={t('إلغاء', 'Cancel')}>
                  <X size={15} />
                </button>
              </form>
            ) : (
              <>
                <span className="rag-conv-row-name">{item.title || t('محادثة بلا عنوان', 'Untitled conversation')}</span>
                <button type="button" className="rag-file-summary-btn" onClick={(event) => startRename(event, item)} title={t('إعادة تسمية المحادثة', 'Rename conversation')}>
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className="rag-file-summary-btn"
                  onClick={(event) => { event.stopPropagation(); setDeleting(item.id); }}
                  title={t('حذف المحادثة', 'Delete conversation')}
                >
                  <Trash2 size={15} />
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      {/* Deleting a conversation destroys its transcript only — the space's
          files are untouched, and the wording says so, because the panel next
          to it is full of files the user did not ask to lose. */}
      <ConfirmModal
        open={deleting !== null}
        danger
        title={t('حذف المحادثة', 'Delete conversation')}
        message={t(
          'سيُحذف سجل هذه المحادثة نهائياً. ملفات الوحدة لا تتأثر. لا يمكن التراجع عن هذا الإجراء.',
          'This permanently deletes the conversation history. The space’s files are not affected. This action cannot be undone.',
        )}
        confirmLabel={t('حذف', 'Delete')}
        cancelLabel={t('إلغاء', 'Cancel')}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </aside>
  );
}
