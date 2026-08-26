import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Loader2 } from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import ChatComposer from '../../../components/ChatComposer';
import ChatMessage from '../../../components/ChatMessage';
import ConfirmModal from '../../../components/ConfirmModal';
import {
  deleteRagMessage,
  getRagConversation,
  listRagMessages,
  RAG_AGENT_KEY,
  sendRagMessage,
  streamEventText,
  streamRagMessage,
} from '../api';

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

/**
 * The middle column of a space: one conversation's transcript and composer.
 *
 * It no longer owns a shell. The header, the error banner and the two side
 * panels belong to `SpaceView`, which is also where the space's files and
 * conversations are fetched ONCE and shared — this column reads only what is
 * private to the open thread (its own metadata and its messages) and reports
 * the rest upward, so nothing here can disagree with the panels beside it.
 */
export default function RagConversation({ conversationId, onLoaded, onTokens, onMissing, onError }) {
  const { t } = useSettings();
  const scrollRef = useRef(null);
  const requestVersion = useRef(0);
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [deletingMessage, setDeletingMessage] = useState(null);

  const loadConversation = useCallback(async () => {
    if (!conversationId) return;
    // A version counter, not an AbortController: switching threads in the left
    // column fires a second load while the first is in flight, and the only
    // thing that matters is that the slower answer never paints over the newer
    // one.
    const version = ++requestVersion.current;
    onError('');
    setConversation(null);
    setMessages([]);
    try {
      const [current, history] = await Promise.all([
        getRagConversation(conversationId),
        listRagMessages(conversationId),
      ]);
      if (version !== requestVersion.current) return;
      // A thread of another agent is not this screen's to render, and neither
      // is one this space does not own — the server answers 404 for that, and
      // both land in the same place.
      if (current.agent_key !== RAG_AGENT_KEY) { onMissing(); return; }
      setConversation(current);
      onLoaded(current);
      setMessages(history.map(toDisplayMessage));
    } catch (err) {
      if (version !== requestVersion.current) return;
      if (err?.response?.status === 404) { onMissing(); return; }
      onError(err?.response?.data?.detail || err.message);
    }
  }, [conversationId, onError, onLoaded, onMissing]);

  useEffect(() => { void loadConversation(); }, [loadConversation]);

  // Keep auto-scroll scoped to the transcript. `scrollIntoView` also scrolls
  // ancestor containers, which made the whole three-column page jump whenever
  // a streamed chunk arrived or a conversation was opened.
  useEffect(() => {
    const transcript = scrollRef.current;
    if (!transcript) return;
    transcript.scrollTo({
      top: transcript.scrollHeight,
      behavior: sending ? 'smooth' : 'auto',
    });
  }, [messages, sending]);

  // The header's counter lives one level up, so the total is pushed rather
  // than recomputed there — `messages` is this column's state and nothing
  // outside it should have to hold a copy to count.
  useEffect(() => {
    onTokens(messages.reduce((total, message) => total + (message.tokens_used || 0), 0));
  }, [messages, onTokens]);

  const send = async () => {
    const content = text.trim();
    if (!content || sending || !conversationId) return;
    const temporaryId = `optimistic:${Date.now()}`;
    const partialReplyId = `${temporaryId}:assistant`;
    let streamedText = '';
    setText('');
    onError('');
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

  // BE-RAG-004. The history is re-read rather than spliced locally: the server
  // deletes softly and keeps the `seq` gap, so re-reading is what shows the
  // real transcript instead of a client-side guess at it.
  const removeMessage = async () => {
    const id = deletingMessage;
    setDeletingMessage(null);
    if (!id || !conversationId) return;
    onError('');
    try {
      await deleteRagMessage(conversationId, id);
      const history = await listRagMessages(conversationId);
      setMessages(history.map(toDisplayMessage));
    } catch (err) { onError(err?.response?.data?.detail || err.message); }
  };

  return (
    <section className="glass-panel rag-chat-panel active">
      <div ref={scrollRef} className="rag-chat-scroll">
        {!conversation && <div className="rag-chat-empty"><Loader2 className="spin" size={28} /></div>}
        {conversation && messages.length === 0 && (
          <div className="rag-chat-empty">
            <Bot size={32} />
            <p>{t('اسأل سؤالاً عن ملفات هذه الوحدة.', 'Ask a question about this space’s files.')}</p>
          </div>
        )}
        {messages.map((message) => (
          <ChatMessage
            key={message.id}
            message={message}
            onDelete={isPersisted(message.id) ? setDeletingMessage : undefined}
          />
        ))}
        {sending && <div className="rag-thinking"><Loader2 size={16} className="spin" /> {t('يفكّر...', 'Thinking...')}</div>}
      </div>
      <ChatComposer
        value={text}
        onChange={setText}
        onSend={send}
        sending={sending || !conversation}
        placeholder={t('اكتب رسالتك…', 'Write a message…')}
      />

      <ConfirmModal
        open={deletingMessage !== null}
        danger
        title={t('حذف الرسالة', 'Delete message')}
        message={t('ستُزال هذه الرسالة من سجل المحادثة. لا يمكن التراجع عن هذا الإجراء.', 'This removes the message from the conversation history. This action cannot be undone.')}
        confirmLabel={t('حذف', 'Delete')}
        cancelLabel={t('إلغاء', 'Cancel')}
        onConfirm={removeMessage}
        onCancel={() => setDeletingMessage(null)}
      />
    </section>
  );
}
