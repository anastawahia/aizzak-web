import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, KeyRound, ArrowLeft, Eye, EyeOff } from 'lucide-react';
import appLogo from '/applogo.png';
import LangToggle from '../components/LangToggle';

export default function Login() {
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Forgot password
  const [showForgot, setShowForgot]       = useState(false);
  const [forgotEmail, setForgotEmail]     = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [forgotError, setForgotError]     = useState('');

  const { login, resetPassword } = useAuth();
  const { lang, t }              = useSettings();
  const navigate                 = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email || !password) return;
    try {
      setError('');
      setLoading(true);
      await login(email.trim(), password);
      navigate('/');
    } catch (err) {
      if (err.code === 'auth/email-not-verified') {
        setError(t(
          'يرجى التحقق من بريدك الإلكتروني أولاً. تحقق من صندوق الوارد والبريد المزعج.',
          'Please verify your email first. Check your inbox and spam folder.'
        ));
      } else {
        setError(t(
          'فشل تسجيل الدخول. تأكد من صحة البريد وكلمة المرور.',
          'Login failed. Check your email and password.'
        ));
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(e) {
    e.preventDefault();
    if (!forgotEmail) return;
    setForgotError('');
    setForgotSuccess(false);
    try {
      setForgotLoading(true);
      await resetPassword(forgotEmail.trim());
      setForgotSuccess(true);
    } catch {
      setForgotError(t('فشل الإرسال. تأكد من صحة البريد.', 'Failed to send. Check the email address.'));
    } finally {
      setForgotLoading(false);
    }
  }

  // ── Forgot Password Screen ──
  if (showForgot) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', width: '100%', padding: '1rem' }}>
        <div className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '400px', padding: '2.5rem' }}>
          <button
            onClick={() => { setShowForgot(false); setForgotSuccess(false); setForgotError(''); }}
            style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '1.5rem', fontFamily: 'inherit', fontSize: '0.9rem' }}
          >
            <ArrowLeft size={16} /> {t('العودة', 'Back')}
          </button>

          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <div style={{ backgroundColor: 'var(--primary-color)', padding: '1rem', borderRadius: '50%', marginBottom: '1rem', boxShadow: 'var(--shadow-glow)', display: 'inline-flex' }}>
              <KeyRound size={28} color="white" />
            </div>
            <h2 style={{ fontSize: '1.4rem', marginBottom: '0.5rem' }}>{t('استعادة كلمة المرور', 'Reset Password')}</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
              {t('أدخل بريدك الإلكتروني وسنرسل لك رابط إعادة التعيين', "Enter your email and we'll send you a reset link")}
            </p>
          </div>

          {forgotSuccess ? (
            <div style={{ textAlign: 'center', padding: '1rem', backgroundColor: 'rgba(16,185,129,0.1)', borderRadius: 'var(--radius-md)', border: '1px solid var(--success-color)', color: 'var(--success-color)', lineHeight: '1.7' }}>
              {t('تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني. تحقق من صندوق الوارد.', 'Password reset link sent to your email. Check your inbox.')}
            </div>
          ) : (
            <form onSubmit={handleForgotPassword} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="input-group">
                <label className="input-label">{t('البريد الإلكتروني', 'Email')}</label>
                <input
                  type="email" className="input-field" required dir="ltr" autoFocus
                  value={forgotEmail} onChange={e => setForgotEmail(e.target.value)}
                  placeholder="name@example.com"
                />
              </div>
              {forgotError && <p style={{ color: 'var(--danger-color)', fontSize: '0.85rem', textAlign: 'center' }}>{forgotError}</p>}
              <button disabled={forgotLoading} type="submit" className="btn btn-primary" style={{ width: '100%' }}>
                {forgotLoading ? t('جاري الإرسال...', 'Sending...') : t('إرسال رابط الاستعادة', 'Send Reset Link')}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  // ── Login Screen ──
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', width: '100%', padding: '1rem' }}>
      <div className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '400px', padding: '2.5rem' }}>

        {/* Language toggle */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
          <LangToggle />
        </div>

        {/* Logo */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '2rem' }}>
          <img src={appLogo} alt="AIZZAK" style={{ width: '72px', height: '72px', borderRadius: '50%', objectFit: 'cover', marginBottom: '1rem', boxShadow: 'var(--shadow-glow)' }} />
          <h1 style={{ fontSize: '1.6rem', fontWeight: '800', color: 'var(--primary-color)', marginBottom: '0.25rem', letterSpacing: '0.5px' }}>
            {t('AIZZAK', 'AIZZAK')}
          </h1>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{t('مرحباً بعودتك!', 'Welcome back!')}</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            {t('سجل دخولك للتحدث مع مساعدك الذكي', 'Sign in to chat with your AI assistant')}
          </p>
        </div>

        {/* Error */}
        {error && (
          <div style={{ backgroundColor: 'rgba(239,68,68,0.1)', color: 'var(--danger-color)', padding: '0.75rem', borderRadius: 'var(--radius-sm)', marginBottom: '0.75rem', textAlign: 'center', border: '1px solid var(--danger-color)' }}>
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="input-group">
            <label className="input-label">{t('البريد الإلكتروني', 'Email')}</label>
            <input
              type="email" className="input-field" required dir="ltr"
              value={email} onChange={e => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <label className="input-label" style={{ margin: 0 }}>{t('كلمة المرور', 'Password')}</label>
              <button
                type="button"
                onClick={() => { setShowForgot(true); setForgotEmail(email); }}
                style={{ background: 'none', border: 'none', color: 'var(--primary-color)', cursor: 'pointer', fontSize: '0.8rem', fontFamily: 'inherit', padding: 0 }}
              >
                {t('نسيت كلمة المرور؟', 'Forgot password?')}
              </button>
            </div>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                className="input-field" required dir="ltr"
                value={password} onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                style={{ paddingLeft: lang === 'ar' ? '3rem' : undefined, paddingRight: lang === 'ar' ? undefined : '3rem' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                style={{
                  position: 'absolute', top: '50%', transform: 'translateY(-50%)',
                  [lang === 'ar' ? 'left' : 'right']: '0.75rem',
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', padding: 0,
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            disabled={!email || !password || loading}
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '0.5rem', opacity: (!email || !password || loading) ? 0.5 : 1 }}
          >
            <LogIn size={20} />
            {loading ? t('جاري تسجيل الدخول...', 'Signing in...') : t('تسجيل الدخول', 'Sign In')}
          </button>
        </form>

        <div style={{ marginTop: '2rem', textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          {t('ليس لديك حساب؟', "Don't have an account?")} <Link to="/register" style={{ fontWeight: '500' }}>{t('إنشاء حساب جديد', 'Create account')}</Link>
        </div>
      </div>
    </div>
  );
}
