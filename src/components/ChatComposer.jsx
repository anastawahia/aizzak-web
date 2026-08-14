import { useRef } from 'react';
import { Send } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';

/**
 * Shared chat composer used by both the agent chat and the RAG chat so the two
 * input boxes match: an auto-growing multi-line textarea + a Send button.
 * Enter sends, Shift+Enter inserts a newline.
 *
 * Props:
 *   value, onChange(text)  controlled textarea value
 *   onSend()               called when the user submits (Enter or button)
 *   sending                disables the box + button while a reply is in flight
 *   placeholder            optional; defaults to "Type your question…"
 */
export default function ChatComposer({ value, onChange, onSend, sending, placeholder }) {
  const { t } = useSettings();
  const ref = useRef(null);

  const grow = (el) => {
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  };

  const submit = () => {
    if (sending || !value.trim()) return;
    onSend();
    if (ref.current) ref.current.style.height = 'auto'; // reset the grown height
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="rag-input-row">
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => { onChange(e.target.value); grow(e.target); }}
        onKeyDown={onKeyDown}
        rows={1}
        placeholder={placeholder || t('اكتب سؤالك...', 'Type your question...')}
        className="rag-input-box"
        disabled={sending}
      />
      <button
        type="button"
        onClick={submit}
        disabled={sending || !value.trim()}
        className="btn btn-primary rag-btn-center"
      >
        <Send size={16} /> {t('إرسال', 'Send')}
      </button>
    </div>
  );
}
