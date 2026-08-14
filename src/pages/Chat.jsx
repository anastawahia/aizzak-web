import { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { sendAgentMessage, getAgentMessages, deleteMessage, getAgent, updateAgentModel } from '../api';
import { Bot, ChevronDown, Cpu, Zap, X } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import { useAuth } from '../contexts/AuthContext';
import ConfirmModal from '../components/ConfirmModal';
import AppHeader from '../components/AppHeader';
import ChatMessage from '../components/ChatMessage';
import ChatComposer from '../components/ChatComposer';
import { useRagModels } from '../hooks/useRagModels';
import { modelAccent } from '../config/models';
import { firstName } from '../utils/name';

export default function Chat() {
  const { agentId } = useParams();
  const { t } = useSettings();
  const { dbUser } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [agent, setAgent] = useState(null);
  const [isChangingModel, setIsChangingModel] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [error, setError] = useState('');
  const messagesEndRef = useRef(null);
  // Race guards: ignore replies from a superseded request or a switched agent.
  const reqRef = useRef(0);
  const agentIdRef = useRef(agentId);

  useEffect(() => { agentIdRef.current = agentId; }, [agentId]);

  useEffect(() => {
    fetchChatHistory();
    fetchAgentDetails();
  }, [agentId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const fetchChatHistory = async () => {
    try {
      const msgs = await getAgentMessages(agentId);
      if (agentIdRef.current === agentId) setMessages(msgs);
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  };

  const fetchAgentDetails = async () => {
    try {
      const data = await getAgent(agentId);
      setAgent(data);
    } catch (err) {
      console.error('Failed to fetch agent details:', err);
    }
  };

  // Optimistic user bubble → show the AI reply immediately → reconcile with the
  // server (so the user row also gets its id), with race guards + inline error.
  const sendMessage = async () => {
    const content = input.trim();
    if (!content || loading) return;
    const agentAtSend = agentId;
    setError('');
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', content, created_at: new Date().toISOString() }]);
    setLoading(true);
    const token = ++reqRef.current;
    try {
      const aiMsg = await sendAgentMessage(agentAtSend, content);
      if (token !== reqRef.current || agentIdRef.current !== agentAtSend) return;
      setMessages((prev) => [...prev, { id: aiMsg.id, role: aiMsg.role || 'assistant', content: aiMsg.content, created_at: aiMsg.created_at, tokens_used: aiMsg.tokens_used }]);
      try {
        const msgs = await getAgentMessages(agentAtSend);
        if (token === reqRef.current && agentIdRef.current === agentAtSend) setMessages(msgs);
      } catch { /* keep the optimistic view if the reconcile fetch fails */ }
    } catch (e) {
      if (token !== reqRef.current || agentIdRef.current !== agentAtSend) return;
      const detail = e?.response?.data?.detail || e.message;
      setMessages((prev) => [...prev, { role: 'assistant', content: '', errorText: detail }]);
      setError(detail);
    } finally {
      if (token === reqRef.current) setLoading(false);
    }
  };

  const handleDeleteMessage = async () => {
    const id = pendingDeleteId;
    setPendingDeleteId(null);
    if (id == null) return;
    try {
      await deleteMessage(id);
      setMessages((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      console.error('Failed to delete message', err);
    }
  };


  const { modelOptions } = useRagModels();
  const totalTokens = messages.reduce((acc, m) => acc + (m.tokens_used || 0), 0);
  const modelDropdownRef = useRef(null);

  useEffect(() => {
    if (!isChangingModel) return;
    const handleClickOutside = (e) => {
      if (modelDropdownRef.current && !modelDropdownRef.current.contains(e.target))
        setIsChangingModel(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isChangingModel]);

  const handleSelectModel = async (value) => {
    try {
      await updateAgentModel(agentId, value);
      setAgent((prev) => ({ ...prev, model_name: value }));
    } catch (err) {
      console.error('Failed to change model', err);
    }
    setIsChangingModel(false);
  };

  const accent = modelAccent(agent?.model_name);

  const modelSwitcher = (
    <div ref={modelDropdownRef} style={{ position: 'relative' }}>
      <button
        onClick={() => setIsChangingModel((v) => !v)}
        className="chat-model-btn"
        title={t('تغيير النموذج', 'Change model')}
        style={{
          display: 'flex', alignItems: 'center', gap: '0.45rem',
          padding: '0.35rem 0.7rem', fontSize: '0.82rem', fontWeight: 600,
          border: `1px solid ${accent}55`,
          borderRadius: 'var(--radius-md)',
          background: `${accent}18`,
          color: accent,
          cursor: 'pointer', whiteSpace: 'nowrap', transition: 'var(--transition)',
        }}
        onMouseEnter={e => { e.currentTarget.style.background = `${accent}30`; e.currentTarget.style.borderColor = `${accent}99`; }}
        onMouseLeave={e => { e.currentTarget.style.background = `${accent}18`; e.currentTarget.style.borderColor = `${accent}55`; }}
      >
        <Cpu size={14} color={accent} />
        <span className="chat-model-name">{modelOptions.find(m => m.value === agent?.model_name)?.label || agent?.model_name || t('النموذج', 'Model')}</span>
        <ChevronDown size={13} style={{ transition: 'transform 0.2s', transform: isChangingModel ? 'rotate(180deg)' : 'none' }} />
      </button>

      {isChangingModel && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 6px)', left: 0, zIndex: 200,
          background: 'var(--surface-color)', border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-md)', overflow: 'hidden',
          boxShadow: '0 8px 24px rgba(0,0,0,0.35)', minWidth: '190px',
        }}>
          {modelOptions.map((m) => {
            const ac = modelAccent(m.value);
            const isActive = agent?.model_name === m.value;
            return (
              <button
                key={m.value}
                onClick={() => handleSelectModel(m.value)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '0.6rem',
                  width: '100%', padding: '0.6rem 0.9rem', border: 'none', cursor: 'pointer',
                  background: isActive ? `${ac}22` : 'transparent',
                  color: isActive ? ac : 'var(--text-primary)',
                  fontSize: '0.85rem', fontWeight: isActive ? 600 : 400,
                  textAlign: 'start', transition: 'background 0.15s',
                  borderLeft: isActive ? `3px solid ${ac}` : '3px solid transparent',
                }}
                onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = `${ac}14`; }}
                onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
              >
                <Cpu size={14} color={ac} />
                {m.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="rag-shell">
      {/* Unified top bar */}
      <AppHeader
        brandTo="/"
        showBackArrow
        hideBrandOnMobile
        subtitle={dbUser?.username
          ? `${t('مرحباً', 'Welcome')}، ${firstName(dbUser.username)} 👋`
          : t('تحدث مع مساعدك الذكي', 'Chat with your AI assistant')}
        center={agent ? <><Bot size={16} /> {agent.name}</> : null}
        leading={modelSwitcher}
        counter={(
          <div className="rag-token-counter" title={t('إجمالي التوكنز', 'Total tokens')}>
            <Zap size={15} /> <span>{totalTokens}</span>
          </div>
        )}
      />

      {error && (
        <div role="alert" className="rag-error-banner">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} aria-label={t('إغلاق', 'Dismiss')}>
            <X size={16} />
          </button>
        </div>
      )}

      {/* Chat panel: messages scroll + composer (shared with the RAG chat).
          `rag-chat-panel-narrow` slims the agent chat column (not RAG). */}
      <div className="glass-panel rag-chat-panel active rag-chat-panel-narrow">
        <div className="rag-chat-scroll">
          {messages.length === 0 && (
            <div className="rag-chat-empty" style={{ maxWidth: '400px' }}>
              <Bot size={48} style={{ opacity: 0.5, marginBottom: '1rem', color: 'var(--primary-color)' }} />
              <h3>{t('أنا مستعد للإجابة على أسئلتك', 'I\'m ready to answer your questions')}</h3>
              <p style={{ marginTop: '0.5rem', fontSize: '0.9rem' }}>
                {t('يمكنك سؤالي عن أي شيء وسأقوم بالبحث في الإنترنت إذا لزم الأمر لمساعدتك في دراستك.', 'You can ask me anything and I\'ll search the internet if needed to help with your studies.')}
              </p>
            </div>
          )}

          {messages.map((m, i) => (
            <ChatMessage
              key={m.id != null ? `id-${m.id}` : `tmp-${i}`}
              message={m}
              onDelete={(id) => setPendingDeleteId(id)}
            />
          ))}

          {/* Typing indicator (kept distinct from the RAG "thinking" line) */}
          {loading && (
            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }} className="animate-fade-in">
              <div style={{ backgroundColor: 'var(--primary-color)', padding: '0.5rem', borderRadius: '50%' }}>
                <Bot size={20} color="white" />
              </div>
              <div style={{ padding: '1rem 1.5rem', backgroundColor: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59,130,246,0.3)', borderRadius: '0 20px 20px 20px', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <span className="typing-dot" style={{ animationDelay: '0ms' }} />
                <span className="typing-dot" style={{ animationDelay: '150ms' }} />
                <span className="typing-dot" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <ChatComposer
          value={input}
          onChange={setInput}
          onSend={sendMessage}
          sending={loading}
        />
      </div>

      <style>{`
        /* Typing indicator dots */
        .typing-dot {
          width: 8px; height: 8px;
          background: var(--primary-color);
          border-radius: 50%;
          display: inline-block;
          animation: typing-bounce 1s infinite ease-in-out;
        }
        @keyframes typing-bounce {
          0%, 80%, 100% { transform: translateY(0); opacity: 0.4; }
          40% { transform: translateY(-6px); opacity: 1; }
        }
      `}</style>

      <ConfirmModal
        open={pendingDeleteId != null}
        danger
        title={t('حذف الرسالة', 'Delete message')}
        message={t('هل تريد حذف هذه الرسالة؟ لا يمكن التراجع عن هذا الإجراء.', 'Delete this message? This action cannot be undone.')}
        confirmLabel={t('حذف', 'Delete')}
        cancelLabel={t('إلغاء', 'Cancel')}
        onConfirm={handleDeleteMessage}
        onCancel={() => setPendingDeleteId(null)}
      />
    </div>
  );
}
