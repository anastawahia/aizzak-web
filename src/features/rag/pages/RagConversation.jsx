import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Bot, Check, Loader2, MessagesSquare, Pencil, Plus, Trash2, X, Zap } from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import { useAuth } from '../../../contexts/AuthContext';
import AppHeader from '../../../components/AppHeader';
import ChatComposer from '../../../components/ChatComposer';
import ChatMessage from '../../../components/ChatMessage';
import ConfirmModal from '../../../components/ConfirmModal';
import { firstName } from '../../../utils/name';
import {
  createRagConversation,
  deleteRagConversation,
  deleteRagMessage,
  getRagConversation,
  listRagConversations,
  listPinnedFileIds,
  listRagMessages,
  listWorkspaceKnowledgeFiles,
  RAG_AGENT_KEY,
  renameRagConversation,
  sendRagMessage,
  streamEventText,
  streamRagMessage,
} from '../api';
import RagModelNotice from '../components/RagModelNotice';
import RagModelPicker from '../components/RagModelPicker';
import WorkspaceFiles from '../components/WorkspaceFiles';

// Optimistic rows carry a locally minted id until the reconciling reload
// replaces them with the server's. They must not offer a delete: the id names
// nothing on the server, so the button could only ever 404.
const isPersisted = (id) => typeof id === 'string' && !id.startsWith('optimistic:');

const toDisplayMessage = (message) => ({
  id: message.id,
  role: message.role,
  content: message.content,
  created_at: message.createdAt,
  tokens_used: message.tokenCount || 0,
});

export default function RagConversation() {
  const { t } = useSettings();
  const { dbUser } = useAuth();
  const navigate = useNavigate();
  // The public route retains its legacy parameter name until R5. IDs are
  // always used as strings; this fallback supports an internal v2 route too.
  const { conversationId: v2ConversationId, agentId } = useParams();
  const conversationId = v2ConversationId ?? agentId;
  const bottomRef = useRef(null);
  const requestVersion = useRef(0);
  const [conversation, setConversation] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [messages, setMessages] = useState([]);
  const [files, setFiles] = useState([]);
  const [pinnedFileIds, setPinnedFileIds] = useState([]);
  const [text, setText] = useState('');
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [deletingMessage, setDeletingMessage] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [error, setError] = useState('');

  const loadLists = useCallback(async () => {
    const [nextConversations, nextFiles] = await Promise.all([listRagConversations(), listWorkspaceKnowledgeFiles()]);
    setConversations(nextConversations);
    setFiles(nextFiles);
    return nextConversations;
  }, []);

  const loadConversation = useCallback(async () => {
    if (!conversationId) return;
    const version = ++requestVersion.current;
    setError('');
    try {
      const [current, history] = await Promise.all([getRagConversation(conversationId), listRagMessages(conversationId)]);
      if (version !== requestVersion.current) return;
      if (current.agent_key !== RAG_AGENT_KEY) {
        navigate('/rag', { replace: true });
        return;
      }
      setConversation(current);
      setMessages(history.map(toDisplayMessage));
    } catch (err) {
      if (version === requestVersion.current) setError(err?.response?.data?.detail || err.message);
    }
  }, [conversationId, navigate]);

  useEffect(() => {
    loadConversation();
    loadLists().catch((err) => setError(err?.response?.data?.detail || err.message));
  }, [loadConversation, loadLists]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, sending]);

  const refreshPins = useCallback(async () => {
    if (!conversationId) return;
    try { setPinnedFileIds(await listPinnedFileIds(conversationId)); }
    catch (err) { setError(err?.response?.data?.detail || err.message); }
  }, [conversationId]);

  useEffect(() => { refreshPins(); }, [refreshPins]);

  const refreshFiles = async () => {
    // The pins are re-read too: deleting a file leaves its pin behind on the
    // server (there is no cross-module cascade), so the panel would otherwise
    // keep showing a pin whose file is gone.
    try {
      setFiles(await listWorkspaceKnowledgeFiles());
      await refreshPins();
    } catch (err) { setError(err?.response?.data?.detail || err.message); }
  };

  const create = async (event) => {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    try {
      const next = await createRagConversation(title);
      navigate(`/rag/${next.id}`);
    } catch (err) { setError(err?.response?.data?.detail || err.message); }
  };

  const send = async () => {
    const content = text.trim();
    if (!content || sending || !conversationId) return;
    const temporaryId = `optimistic:${Date.now()}`;
    const partialReplyId = `${temporaryId}:assistant`;
    let streamedText = '';
    setText('');
    setError('');
    setMessages((previous) => [...previous, { id: temporaryId, role: 'user', content, created_at: new Date().toISOString(), tokens_used: 0 }]);
    setSending(true);
    try {
      try {
        await streamRagMessage(conversationId, content, (payload) => {
          const chunk = streamEventText(payload);
          if (!chunk) return;
          streamedText += chunk;
          setMessages((previous) => {
            const partial = { id: partialReplyId, role: 'assistant', content: streamedText, created_at: new Date().toISOString(), tokens_used: 0 };
            return previous.some((message) => message.id === partialReplyId)
              ? previous.map((message) => (message.id === partialReplyId ? partial : message))
              : [...previous, partial];
          });
        });
      } catch (streamError) {
        const status = streamError?.status;
        // Only retry as JSON when streaming was rejected before any content.
        // Retrying after a partial stream could submit the same prompt twice.
        if (streamedText || ![406, 415, 501].includes(status)) throw streamError;
        const reply = await sendRagMessage(conversationId, content);
        if (reply) setMessages((previous) => [...previous, toDisplayMessage(reply)]);
      }
      // Reconcile the authoritative history so the user message gets its real UUID.
      const history = await listRagMessages(conversationId);
      setMessages(history.map(toDisplayMessage));
    } catch (err) {
      setMessages((previous) => [...previous, { id: `${temporaryId}:error`, role: 'assistant', content: '', errorText: err?.response?.data?.detail || err.message }]);
    } finally { setSending(false); }
  };

  const startRename = (event, item) => {
    event.stopPropagation();
    setRenaming(item.id);
    setRenameTitle(item.title || '');
  };

  const submitRename = async (event) => {
    event.preventDefault();
    const id = renaming;
    setRenaming(null);
    if (!id) return;
    setError('');
    try {
      const renamed = await renameRagConversation(id, renameTitle);
      setConversations((previous) => previous.map((item) => (item.id === id ? renamed : item)));
      // The header renders the open thread's title, so it has to follow the
      // rename when the row being edited is the one on screen.
      if (id === conversationId) setConversation(renamed);
    } catch (err) { setError(err?.response?.data?.detail || err.message); }
  };

  const remove = async () => {
    const id = deleting;
    setDeleting(null);
    if (!id) return;
    try {
      await deleteRagConversation(id);
      const remaining = await listRagConversations();
      navigate(remaining[0] ? `/rag/${remaining[0].id}` : '/rag');
    } catch (err) { setError(err?.response?.data?.detail || err.message); }
  };

  // BE-RAG-004. The history is re-read rather than spliced locally: the server
  // deletes softly and keeps the `seq` gap, so re-reading is what shows the
  // real transcript instead of a client-side guess at it.
  const removeMessage = async () => {
    const id = deletingMessage;
    setDeletingMessage(null);
    if (!id || !conversationId) return;
    setError('');
    try {
      await deleteRagMessage(conversationId, id);
      const history = await listRagMessages(conversationId);
      setMessages(history.map(toDisplayMessage));
    } catch (err) { setError(err?.response?.data?.detail || err.message); }
  };

  const totalTokens = messages.reduce((total, message) => total + (message.tokens_used || 0), 0);
  return (
    <div className="rag-shell rag-feature-shell">
      <AppHeader
        brandTo="/rag"
        showBackArrow
        hideBrandOnMobile
        subtitle={dbUser?.username ? `${t('مرحباً', 'Welcome')}، ${firstName(dbUser.username)} 👋` : t('اسأل بياناتك', 'Ask Your Data')}
        center={conversation ? <><MessagesSquare size={16} /> {conversation.title || t('محادثة بلا عنوان', 'Untitled conversation')}</> : null}
        counter={<div className="rag-token-counter"><Zap size={15} /><span>{totalTokens}</span></div>}
      />
      {error && <div role="alert" className="rag-error-banner"><span>{error}</span><button type="button" onClick={() => setError('')}><X size={16} /></button></div>}
      <main className="rag-workspace rag-feature-workspace">
        <aside className="glass-panel rag-side-panel rag-conv-panel rag-conv-panel-static">
          {creating ? <form onSubmit={create} className="rag-create-form"><label className="input-label rag-label-sm">{t('اسم المحادثة', 'Conversation name')}</label><input autoFocus className="input-field rag-create-input" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} /><div className="rag-btn-row"><button className="btn btn-primary" disabled={!newTitle.trim()}><Check size={15} />{t('إنشاء', 'Create')}</button><button type="button" className="btn btn-secondary" onClick={() => setCreating(false)}>{t('إلغاء', 'Cancel')}</button></div><RagModelNotice /></form> : <button type="button" className="btn btn-primary rag-btn-center" onClick={() => { setNewTitle(''); setCreating(true); }}><Plus size={16} />{t('محادثة جديدة', 'New conversation')}</button>}
          <RagModelPicker conversation={conversation} onChanged={setConversation} />
          <div className="rag-panel-divider" />
          <div className="rag-conv-listhead"><MessagesSquare size={16} /><h3 className="rag-panel-title">{t('المحادثات', 'Conversations')}</h3><span className="rag-panel-count">{conversations.length}</span></div>
          <div className="rag-scroll-list rag-conv-scroll">{conversations.length === 0 && <p className="rag-empty-hint">{t('لا توجد محادثات. ابدأ محادثة جديدة.', 'No conversations. Start a new one.')}</p>}{conversations.map((item) => <div key={item.id} className={`rag-conv-row${item.id === conversationId ? ' active' : ''}`} onClick={() => renaming !== item.id && item.id !== conversationId && navigate(`/rag/${item.id}`)}>{renaming === item.id ? (
            <form onSubmit={submitRename} className="rag-rename-form" onClick={(event) => event.stopPropagation()}>
              <input autoFocus className="input-field rag-rename-input" value={renameTitle} onChange={(event) => setRenameTitle(event.target.value)} aria-label={t('اسم المحادثة', 'Conversation name')} />
              <button className="rag-file-summary-btn" title={t('حفظ', 'Save')}><Check size={15} /></button>
              <button type="button" className="rag-file-summary-btn" onClick={() => setRenaming(null)} title={t('إلغاء', 'Cancel')}><X size={15} /></button>
            </form>
          ) : <><span className="rag-conv-row-name">{item.title || t('محادثة بلا عنوان', 'Untitled conversation')}</span><button type="button" className="rag-file-summary-btn" onClick={(event) => startRename(event, item)} title={t('إعادة تسمية المحادثة', 'Rename conversation')}><Pencil size={15} /></button><button type="button" className="rag-file-summary-btn" onClick={(event) => { event.stopPropagation(); setDeleting(item.id); }} title={t('حذف المحادثة', 'Delete conversation')}><Trash2 size={15} /></button></>}</div>)}</div>
        </aside>

        <section className="glass-panel rag-chat-panel active">
          <div className="rag-chat-scroll">
            {!conversation && !error && <div className="rag-chat-empty"><Loader2 className="spin" size={28} /></div>}
            {conversation && messages.length === 0 && <div className="rag-chat-empty"><Bot size={32} /><p>{t('اسأل سؤالاً عن ملفات مساحة العمل.', 'Ask a question about workspace files.')}</p></div>}
            {messages.map((message) => <ChatMessage key={message.id} message={message} onDelete={isPersisted(message.id) ? setDeletingMessage : undefined} />)}
            {sending && <div className="rag-thinking"><Loader2 size={16} className="spin" /> {t('يفكّر...', 'Thinking...')}</div>}
            <div ref={bottomRef} />
          </div>
          <ChatComposer
            value={text}
            onChange={setText}
            onSend={send}
            sending={sending || !conversation}
            placeholder={t('اكتب رسالتك…', 'Write a message…')}
          />
        </section>

        <WorkspaceFiles
          files={files}
          onChanged={refreshFiles}
          conversationId={conversationId}
          pinnedFileIds={pinnedFileIds}
          onPinsChanged={refreshPins}
        />
      </main>
      <ConfirmModal open={deleting !== null} danger title={t('حذف المحادثة', 'Delete conversation')} message={t('سيُحذف سجل هذه المحادثة نهائياً. لا يمكن التراجع عن هذا الإجراء.', 'This permanently deletes the conversation history. This action cannot be undone.')} confirmLabel={t('حذف', 'Delete')} cancelLabel={t('إلغاء', 'Cancel')} onConfirm={remove} onCancel={() => setDeleting(null)} />
      <ConfirmModal open={deletingMessage !== null} danger title={t('حذف الرسالة', 'Delete message')} message={t('ستُزال هذه الرسالة من سجل المحادثة. لا يمكن التراجع عن هذا الإجراء.', 'This removes the message from the conversation history. This action cannot be undone.')} confirmLabel={t('حذف', 'Delete')} cancelLabel={t('إلغاء', 'Cancel')} onConfirm={removeMessage} onCancel={() => setDeletingMessage(null)} />
    </div>
  );
}
