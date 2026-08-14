import { ArrowLeft } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSettings } from '../contexts/SettingsContext';

/**
 * "Back" link button (RTL-aware arrow). Prefers the entry point recorded by
 * AppFooter (`location.state.from`) so back returns to the page the user came
 * from instead of a sibling footer page; falls back to one history step.
 */
export default function BackButton({ label, onClick }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { t, lang } = useSettings();

  const goBack = () => {
    const from = location.state?.from;
    if (from) navigate(from);
    else navigate(-1);
  };

  return (
    <button
      onClick={onClick || goBack}
      style={{
        background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)',
        display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem',
        padding: '0.4rem 0', fontFamily: 'inherit',
      }}
    >
      <ArrowLeft size={18} style={{ transform: lang === 'ar' ? 'rotate(180deg)' : 'none' }} />
      {label || t('رجوع', 'Back')}
    </button>
  );
}
