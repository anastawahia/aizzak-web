import { useEffect, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';

/**
 * Themed confirmation modal — a drop-in replacement for window.confirm().
 *
 * Closes on Escape / backdrop click, traps initial focus on the confirm button,
 * and supports a danger variant for destructive actions.
 */
export default function ConfirmModal({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = false,
  onConfirm,
  onCancel,
}) {
  const { t } = useSettings();
  const confirmRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', onKey);
    confirmRef.current?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const accent = danger ? 'var(--danger-color)' : 'var(--primary-color)';

  return (
    <div
      onClick={onCancel}
      style={{
        position: 'fixed', inset: 0, zIndex: 1000,
        backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem',
        animation: 'confirmFade 0.15s ease',
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        onClick={e => e.stopPropagation()}
        style={{
          width: '100%', maxWidth: '420px',
          backgroundColor: 'var(--surface-color)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-lg)',
          padding: '1.5rem', position: 'relative',
          animation: 'confirmPop 0.18s cubic-bezier(0.16,1,0.3,1)',
        }}
      >
        <button
          onClick={onCancel}
          aria-label={t('إغلاق', 'Close')}
          style={{ position: 'absolute', top: '1rem', insetInlineEnd: '1rem', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', padding: '0.2rem' }}
        >
          <X size={18} />
        </button>

        <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
          <div style={{ flexShrink: 0, width: '40px', height: '40px', borderRadius: '50%', background: `${danger ? 'rgba(239,68,68,0.12)' : 'rgba(59,130,246,0.12)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <AlertTriangle size={20} color={accent} />
          </div>
          <div style={{ flex: 1, paddingTop: '0.1rem' }}>
            {title && <h3 style={{ fontSize: '1.05rem', marginBottom: '0.4rem' }}>{title}</h3>}
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.6, whiteSpace: 'pre-line' }}>{message}</p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button onClick={onCancel} className="btn btn-secondary" style={{ flex: 1 }}>
            {cancelLabel || t('إلغاء', 'Cancel')}
          </button>
          <button
            ref={confirmRef}
            onClick={onConfirm}
            className="btn"
            style={{ flex: 1, background: accent, color: '#fff', border: 'none' }}
          >
            {confirmLabel || t('تأكيد', 'Confirm')}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes confirmFade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes confirmPop { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }
      `}</style>
    </div>
  );
}
