import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, Check, Database, MessagesSquare, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import { useAuth } from '../../../contexts/AuthContext';
import AppFooter from '../../../components/AppFooter';
import AppHeader from '../../../components/AppHeader';
import ConfirmModal from '../../../components/ConfirmModal';
import {
  createRagConversation,
  deleteRagConversation,
  listPinnedFileIds,
  listRagConversations,
  listRagFiles,
  renameRagConversation,
} from '../api';
import RagModelNotice from '../components/RagModelNotice';

export default function RagHome() {
  const { t } = useSettings();
  const { dbUser } = useAuth();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  // conversation id → how many of its pinned files still exist. Counting the
  // intersection rather than the raw pins is what keeps the chip true: a pin
  // outlives the file it names (no cross-module cascade on the server), and a
  // card promising files the workspace no longer has would be a lie the user
  // cannot act on.
  const [pinCounts, setPinCounts] = useState({});
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [nextConversations, workspaceFiles] = await Promise.all([
        listRagConversations(),
        listRagFiles(),
      ]);
      setConversations(nextConversations);
      const live = new Set(workspaceFiles.map((file) => file.id));
      const counted = await Promise.all(nextConversations.map(async (conversation) => {
        const pins = await listPinnedFileIds(conversation.id);
        return [conversation.id, pins.filter((id) => live.has(id)).length];
      }));
      setPinCounts(Object.fromEntries(counted));
    } catch (err) { setError(err?.response?.data?.detail || err.message); }
  }, []);
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  const create = async (event) => {
    event.preventDefault();
    const value = title.trim();
    if (!value) return;
    setError('');
    try {
      const conversation = await createRagConversation(value);
      navigate(`/rag/${conversation.id}`);
    } catch (err) { setError(err?.response?.data?.detail || err.message); }
  };

  // The card is itself a navigation target, so every control inside the
  // rename form has to stop the click before it opens the conversation.
  const startRename = (event, conversation) => {
    event.stopPropagation();
    setRenaming(conversation.id);
    setRenameTitle(conversation.title || '');
  };

  const submitRename = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    const id = renaming;
    setRenaming(null);
    if (!id) return;
    setError('');
    try { await renameRagConversation(id, renameTitle); await load(); }
    catch (err) { setError(err?.response?.data?.detail || err.message); }
  };

  const remove = async () => {
    const id = deleting;
    setDeleting(null);
    if (!id) return;
    try { await deleteRagConversation(id); await load(); }
    catch (err) { setError(err?.response?.data?.detail || err.message); }
  };

  return (
    <div className="rag-shell rag-shell-scroll">
      <AppHeader brandTo="/" showBackArrow subtitle={dbUser?.username ? `${t('مرحباً', 'Welcome')}، ${dbUser.username}` : t('اسأل بياناتك', 'Ask Your Data')} />
      {error && <div role="alert" className="rag-error-banner"><span>{error}</span><button type="button" onClick={() => setError('')}><X size={16} /></button></div>}
      <main className="rag-landing">
        <section className="glass-panel rag-landing-panel">
          <div className="rag-landing-title"><span className="rag-landing-title-icon"><Database size={18} /></span><h2>{t('اسأل بياناتك', 'Ask Your Data')}</h2></div>
          {creating ? (
            <form onSubmit={create} className="rag-create-form">
              <label className="input-label rag-label-sm">{t('اسم المحادثة', 'Conversation name')}</label>
              <input autoFocus className="input-field rag-create-input" value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t('أدخل اسماً للمحادثة', 'Enter a conversation name')} />
              <div className="rag-btn-row"><button className="btn btn-primary rag-btn-center" disabled={!title.trim()}><Check size={15} />{t('إنشاء', 'Create')}</button><button type="button" className="btn btn-secondary" onClick={() => setCreating(false)}>{t('إلغاء', 'Cancel')}</button></div>
              <RagModelNotice />
            </form>
          ) : <button type="button" className="btn btn-primary rag-btn-center" onClick={() => { setTitle(''); setCreating(true); }}><Plus size={16} /> {t('محادثة جديدة', 'New conversation')}</button>}
          <div className="rag-panel-divider" />
          <div className="rag-conv-listhead"><MessagesSquare size={16} /><h3 className="rag-panel-title">{t('المحادثات', 'Conversations')}</h3><span className="rag-panel-count">{conversations.length}</span></div>
          {conversations.length === 0 ? (
            <div className="rag-landing-empty"><div className="rag-landing-empty-icon"><Bot size={30} /></div><h3>{t('اسأل بياناتك', 'Ask Your Data')}</h3><p>{t('أنشئ محادثة ثم ارفع ملفات مساحة العمل واسأل الوكيل عنها.', 'Create a conversation, upload workspace files, then ask the agent about them.')}</p></div>
          ) : <div className="rag-scroll-list rag-landing-scroll">{conversations.map((conversation) => (
            <article key={conversation.id} className="rag-conv-card" onClick={() => navigate(`/rag/${conversation.id}`)}>
              <div className="rag-conv-card-avatar"><MessagesSquare size={20} /></div>
              {renaming === conversation.id ? (
                <form onSubmit={submitRename} className="rag-rename-form" onClick={(event) => event.stopPropagation()}>
                  <input autoFocus className="input-field rag-rename-input" value={renameTitle} onChange={(event) => setRenameTitle(event.target.value)} aria-label={t('اسم المحادثة', 'Conversation name')} />
                  <button className="rag-file-summary-btn" title={t('حفظ', 'Save')}><Check size={16} /></button>
                  <button type="button" className="rag-file-summary-btn" onClick={() => setRenaming(null)} title={t('إلغاء', 'Cancel')}><X size={16} /></button>
                </form>
              ) : <div className="rag-conv-card-body"><span className="rag-conv-card-name">{conversation.title || t('محادثة بلا عنوان', 'Untitled conversation')}</span><div className="rag-conv-card-chips"><span className="rag-chip" title={pinCounts[conversation.id] ? t('ملفات مثبَّتة تُجيب منها هذه المحادثة', 'Pinned files this conversation answers from') : t('بلا تثبيت: تجيب من كامل مساحة العمل', 'Unpinned: answers from the whole workspace')}><Database size={13} /> {pinCounts[conversation.id]
                ? t(`${pinCounts[conversation.id]} ملف مثبَّت`, `${pinCounts[conversation.id]} pinned`)
                : t('كامل مساحة العمل', 'Whole workspace')}</span></div></div>}
              <div className="rag-card-actions"><button type="button" className="rag-file-summary-btn" onClick={(event) => startRename(event, conversation)} title={t('إعادة تسمية المحادثة', 'Rename conversation')}><Pencil size={16} /></button><button type="button" className="rag-file-summary-btn" onClick={(event) => { event.stopPropagation(); setDeleting(conversation.id); }} title={t('حذف المحادثة', 'Delete conversation')}><Trash2 size={16} /></button></div>
            </article>
          ))}</div>}
        </section>
      </main>
      <AppFooter variant="row" />
      <ConfirmModal open={deleting !== null} danger title={t('حذف المحادثة', 'Delete conversation')} message={t('سيُحذف سجل هذه المحادثة نهائياً. لا يمكن التراجع عن هذا الإجراء.', 'This permanently deletes the conversation history. This action cannot be undone.')} confirmLabel={t('حذف', 'Delete')} cancelLabel={t('إلغاء', 'Cancel')} onConfirm={remove} onCancel={() => setDeleting(null)} />
    </div>
  );
}
