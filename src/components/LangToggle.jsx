import { Globe } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';

/** Small "العربية / English" language toggle button (used on the auth pages). */
export default function LangToggle({ style }) {
  const { lang, setLang } = useSettings();
  return (
    <button
      onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
      style={{
        background: 'none', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)',
        padding: '0.35rem 0.75rem', cursor: 'pointer', color: 'var(--text-secondary)',
        fontFamily: 'inherit', fontSize: '0.82rem', display: 'flex', alignItems: 'center',
        gap: '0.3rem', transition: 'all 0.2s', ...style,
      }}
      onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--primary-color)')}
      onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--border-color)')}
    >
      <Globe size={14} />
      {lang === 'ar' ? 'English' : 'العربية'}
    </button>
  );
}
