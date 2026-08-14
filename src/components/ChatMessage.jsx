import { useState } from 'react';
import { Trash2, Copy, Check } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { useSettings } from '../contexts/SettingsContext';

/**
 * Shared chat message row used by both the agent chat and the RAG chat so
 * messages look identical: markdown with syntax-highlighted + copyable code
 * blocks, tokens + time, and copy/delete actions revealed on row hover.
 * No avatars — the bubble carries the message on its own.
 *
 * `message` shape: { id?, role: 'user' | 'ai' | 'assistant', content,
 *                    created_at?, tokens_used?, errorText? }
 *   onDelete(id)  optional; opens the page's delete confirmation
 */
export default function ChatMessage({ message, onDelete }) {
  const { t, lang } = useSettings();
  const [copied, setCopied] = useState(null); // 'response' | 'code' | null

  const isUser = message.role === 'user';

  const copy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    return new Date(dateStr).toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' });
  };

  const hasMeta = !message.errorText && (message.created_at || message.tokens_used > 0);
  const showActions = !isUser || message.id != null;

  return (
    <div className={`rag-msg-row${isUser ? ' user' : ''}`}>
      <div className={`rag-msg-bubble${isUser ? ' user' : ''}`}>
        {message.errorText ? (
          <span className="rag-msg-error">{message.errorText}</span>
        ) : isUser ? (
          <span className="rag-msg-text">{message.content}</span>
        ) : (
          <div className="markdown-body">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code({ node, className, children, ...props }) {
                  const match = /language-(\w+)/.exec(className || '');
                  // Block code carries a language class; inline code does not.
                  return match ? (
                    <div style={{ position: 'relative', marginTop: '0.75rem' }}>
                      <SyntaxHighlighter
                        style={oneDark}
                        language={match[1]}
                        PreTag="div"
                        customStyle={{ borderRadius: '0.6rem', fontSize: '0.85rem', margin: 0 }}
                        {...props}
                      >
                        {String(children).replace(/\n$/, '')}
                      </SyntaxHighlighter>
                      <button
                        type="button"
                        onClick={() => copy(String(children).replace(/\n$/, ''), 'code')}
                        style={{ position: 'absolute', top: '0.5rem', insetInlineEnd: '0.5rem', background: 'rgba(255,255,255,0.1)', border: 'none', borderRadius: '0.4rem', padding: '0.2rem 0.5rem', cursor: 'pointer', color: '#ccc', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                      >
                        {copied === 'code' ? <Check size={12} /> : <Copy size={12} />}
                        {copied === 'code' ? t('تم النسخ', 'Copied') : t('نسخ', 'Copy')}
                      </button>
                    </div>
                  ) : (
                    <code {...props}>{children}</code>
                  );
                },
              }}
            >
              {message.content}
            </ReactMarkdown>
          </div>
        )}

        {hasMeta && (
          <div className="rag-msg-meta">
            {!isUser && message.tokens_used > 0 && (
              <span>{message.tokens_used} {t('توكن', 'tokens')}</span>
            )}
            {message.created_at && <span className="rag-msg-time">{formatTime(message.created_at)}</span>}
          </div>
        )}
      </div>

      {showActions && (
        <div className="rag-msg-actions">
          {!isUser && !message.errorText && (
            <button
              type="button"
              onClick={() => copy(message.content, 'response')}
              title={t('نسخ الرد', 'Copy response')}
              className="rag-msg-action-btn"
            >
              {copied === 'response' ? <Check size={15} color="var(--success-color)" /> : <Copy size={15} />}
            </button>
          )}
          {message.id != null && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(message.id)}
              title={t('حذف الرسالة', 'Delete message')}
              className="rag-msg-action-btn danger"
            >
              <Trash2 size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
