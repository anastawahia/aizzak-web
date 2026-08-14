import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { Mail, Loader } from 'lucide-react';

export default function VerifyEmail() {
  const { currentUser, resendVerificationEmail, logout } = useAuth();
  const { t } = useSettings();
  const [resendLoading, setResendLoading] = useState(false);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [resendError, setResendError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (currentUser && currentUser.emailVerified) navigate('/');
  }, [currentUser, navigate]);

  useEffect(() => {
    if (!currentUser) navigate('/login');
  }, [currentUser, navigate]);

  async function handleResend() {
    try {
      setResendError('');
      setResendSuccess(false);
      setResendLoading(true);
      await resendVerificationEmail();
      setResendSuccess(true);
    } catch {
      setResendError(t('فشل إعادة الإرسال. حاول مجدداً.', 'Failed to resend. Please try again.'));
    } finally {
      setResendLoading(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', width: '100%', padding: '1rem' }}>
      <div className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '440px', padding: '2.5rem', textAlign: 'center' }}>

        <div style={{ backgroundColor: 'var(--primary-color)', padding: '1rem', borderRadius: '50%', marginBottom: '1.5rem', boxShadow: 'var(--shadow-glow)', display: 'inline-flex' }}>
          <Mail size={32} color="white" />
        </div>

        <h2 style={{ fontSize: '1.5rem', marginBottom: '0.75rem' }}>
          {t('تحقق من بريدك الإلكتروني', 'Verify your email')}
        </h2>

        <p style={{ color: 'var(--text-secondary)', lineHeight: '1.8', marginBottom: '0.5rem' }}>
          {t('تم إرسال رابط التحقق إلى:', 'A verification link was sent to:')}
        </p>
        <p style={{ color: 'var(--primary-color)', fontWeight: '600', marginBottom: '1.5rem', direction: 'ltr' }}>
          {currentUser?.email}
        </p>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '2rem' }}>
          <Loader size={16} style={{ animation: 'spin 1.5s linear infinite' }} />
          <span>{t('في انتظار التحقق... سيتم تسجيل الدخول تلقائياً', 'Waiting for verification... you will be signed in automatically')}</span>
        </div>

        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
          {t('إذا لم تجد الرسالة، تحقق من مجلد البريد المزعج (Spam).', "If you don't find the email, check your Spam folder.")}
        </p>

        {resendSuccess && (
          <p style={{ color: 'var(--primary-color)', fontSize: '0.9rem', marginBottom: '1rem' }}>
            {t('تم إعادة إرسال رابط التحقق.', 'Verification link resent.')}
          </p>
        )}
        {resendError && (
          <p style={{ color: 'var(--danger-color)', fontSize: '0.9rem', marginBottom: '1rem' }}>
            {resendError}
          </p>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          <button onClick={handleResend} disabled={resendLoading} className="btn btn-secondary" style={{ width: '100%' }}>
            {resendLoading
              ? t('جاري الإرسال...', 'Sending...')
              : t('إعادة إرسال رابط التحقق', 'Resend Verification Email')}
          </button>
          <button onClick={handleLogout} className="btn" style={{ width: '100%', background: 'transparent', color: 'var(--text-secondary)', border: '1px solid var(--border-color)' }}>
            {t('تسجيل الخروج', 'Sign Out')}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
