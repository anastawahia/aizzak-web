import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Eye, EyeOff } from 'lucide-react';
import appLogo from '/applogo.png';
import LangToggle from '../components/LangToggle';

export default function Register() {
  const [username,        setUsername]        = useState('');
  const [email,           setEmail]           = useState('');
  const [password,        setPassword]        = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error,           setError]           = useState('');
  const [loading,         setLoading]         = useState(false);
  const [showPassword,    setShowPassword]    = useState(false);
  const [showConfirm,     setShowConfirm]     = useState(false);

  const { signup }       = useAuth();
  const { t, lang }      = useSettings();
  const navigate         = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();

    // Validate all fields filled — same as Android
    if (!username || !email || !password || !passwordConfirm) {
      return setError(t('يرجى ملء جميع الحقول', 'Please fill all fields'));
    }
    if (username.trim().length < 2) {
      return setError(t('اسم المستخدم يجب أن يكون حرفين على الأقل', 'Username must be at least 2 characters'));
    }
    if (password !== passwordConfirm) {
      return setError(t('كلمات المرور غير متطابقة', 'Passwords do not match'));
    }
    if (password.length < 6) {
      return setError(t('كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'Password must be at least 6 characters'));
    }

    try {
      setError('');
      setLoading(true);
      await signup(email.trim(), password, username.trim());
      navigate('/verify-email');
    } catch {
      // Generic error — same as Android (no Firebase error details exposed)
      setError(t(
        'فشل إنشاء الحساب. تأكد من أن البريد غير مستخدم مسبقاً.',
        'Failed to create account. Email may already be in use.'
      ));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', width: '100%', padding: '1rem' }}>
      <div className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '400px', padding: '2.5rem' }}>

        {/* Language toggle */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
          <LangToggle />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '2rem' }}>
          <img src={appLogo} alt="AIZZAK" style={{ width: '72px', height: '72px', borderRadius: '50%', objectFit: 'cover', marginBottom: '1rem', boxShadow: 'var(--shadow-glow)' }} />
          <h1 style={{ fontSize: '1.6rem', fontWeight: '800', color: 'var(--primary-color)', marginBottom: '0.25rem', letterSpacing: '0.5px' }}>
            {t('AIZZAK', 'AIZZAK')}
          </h1>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '0.5rem' }}>{t('حساب جديد', 'New Account')}</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', textAlign: 'center' }}>
            {t('انضم إلينا وابدأ بتخصيص مساعدك الذكي الخاص بك', 'Join us and start customizing your own AI assistant')}
          </p>
        </div>

        {error && (
          <div style={{ backgroundColor: 'rgba(239,68,68,0.1)', color: 'var(--danger-color)', padding: '0.75rem', borderRadius: 'var(--radius-sm)', marginBottom: '1rem', textAlign: 'center', border: '1px solid var(--danger-color)' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Username */}
          <div className="input-group">
            <label className="input-label">{t('اسم المستخدم', 'Username')}</label>
            <input
              type="text" className="input-field" required
              value={username} onChange={e => setUsername(e.target.value)}
              placeholder={t('أدخل اسمك', 'Enter your name')}
              minLength={2}
            />
          </div>

          {/* Email */}
          <div className="input-group">
            <label className="input-label">{t('البريد الإلكتروني', 'Email')}</label>
            <input
              type="email" className="input-field" required dir="ltr"
              value={email} onChange={e => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </div>

          {/* Password */}
          <div className="input-group">
            <label className="input-label">{t('كلمة المرور', 'Password')}</label>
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

          {/* Confirm Password */}
          <div className="input-group">
            <label className="input-label">{t('تأكيد كلمة المرور', 'Confirm Password')}</label>
            <div style={{ position: 'relative' }}>
              <input
                type={showConfirm ? 'text' : 'password'}
                className="input-field" required dir="ltr"
                value={passwordConfirm} onChange={e => setPasswordConfirm(e.target.value)}
                placeholder="••••••••"
                style={{ paddingLeft: lang === 'ar' ? '3rem' : undefined, paddingRight: lang === 'ar' ? undefined : '3rem' }}
              />
              <button
                type="button"
                onClick={() => setShowConfirm(v => !v)}
                style={{
                  position: 'absolute', top: '50%', transform: 'translateY(-50%)',
                  [lang === 'ar' ? 'left' : 'right']: '0.75rem',
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', padding: 0,
                }}
              >
                {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <button
            disabled={loading}
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '0.5rem', opacity: loading ? 0.6 : 1 }}
          >
            <UserPlus size={20} />
            {loading ? t('جاري الإنشاء...', 'Creating...') : t('إنشاء حساب', 'Create Account')}
          </button>
        </form>

        <div style={{ marginTop: '2rem', textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
          {t('لديك حساب بالفعل؟', 'Already have an account?')}{' '}
          <Link to="/login" style={{ fontWeight: '500' }}>{t('تسجيل الدخول', 'Sign In')}</Link>
        </div>
      </div>
    </div>
  );
}
