import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSettings } from '../contexts/SettingsContext';
import { CheckCircle } from 'lucide-react';

export default function GmailSuccess() {
  const [params] = useSearchParams();
  const { t } = useSettings();
  const navigate = useNavigate();
  const email = params.get('email') || '';

  useEffect(() => {
    const timer = setTimeout(() => navigate('/'), 3000);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      backgroundColor: 'var(--bg-color)',
    }}>
      <div style={{
        textAlign: 'center', padding: '2.5rem 2rem',
        backgroundColor: 'var(--surface-color)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border-color)',
        maxWidth: '380px', width: '90%',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem',
      }}>
        <div style={{
          width: '64px', height: '64px', borderRadius: '50%',
          backgroundColor: 'rgba(34,197,94,0.15)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>
          <CheckCircle size={36} color="#22c55e" />
        </div>

        <h2 style={{ fontSize: '1.2rem', fontWeight: '700', color: 'var(--text-primary)' }}>
          {t('تم ربط Gmail بنجاح!', 'Gmail Connected!')}
        </h2>

        {email && (
          <p style={{
            fontSize: '0.9rem', color: 'var(--text-secondary)',
            backgroundColor: 'var(--input-bg)',
            padding: '0.5rem 1rem', borderRadius: 'var(--radius-md)',
            direction: 'ltr',
          }}>
            {email}
          </p>
        )}

        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          {t('جاري إعادة التوجيه...', 'Redirecting...')}
        </p>

        <button
          onClick={() => navigate('/')}
          className="btn btn-primary"
          style={{ width: '100%', marginTop: '0.5rem' }}
        >
          {t('العودة للتطبيق', 'Back to App')}
        </button>
      </div>
    </div>
  );
}
