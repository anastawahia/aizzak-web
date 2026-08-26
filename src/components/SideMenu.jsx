import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import {
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider
} from 'firebase/auth';
import { X, User, Wrench, Settings, Sun, Moon, Monitor, Globe, KeyRound, LogOut, Shield, Pencil, Check, CheckCircle2, ChevronDown, ChevronUp, Trash2, AlertTriangle, CloudSun, Search, Calculator, DollarSign, Newspaper, Trophy, Mail, Link2, Link2Off, RefreshCw, Cpu, Type, Info, BadgeCheck, Eye, EyeOff } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MODELS } from '../config/models';
import ProviderKeys from './ProviderKeys';

const APP_VERSION = '1.0.0';

// Built-in (always-on) agent tools — data extracted from the markup for easy upkeep.
const BUILTIN_TOOLS = [
  { icon: CloudSun,   color: '#38bdf8', nameAr: 'الطقس',              nameEn: 'Weather',          descAr: 'الطقس الحالي والتوقعات لأي مدينة في العالم', descEn: 'Current weather & forecast for any city' },
  { icon: DollarSign, color: '#facc15', nameAr: 'أسعار العملات',      nameEn: 'Currency Exchange', descAr: 'تحويل العملات وأسعار الصرف الحية',           descEn: 'Live currency conversion & exchange rates' },
  { icon: Trophy,     color: '#34d399', nameAr: 'أخبار الرياضة',      nameEn: 'Sports',           descAr: 'نتائج حية، معلومات اللاعبين والأندية',       descEn: 'Live scores, player & club info' },
  { icon: Newspaper,  color: '#f87171', nameAr: 'الأخبار',           nameEn: 'News',             descAr: 'آخر الأخبار والعناوين من مصادر عالمية',      descEn: 'Latest headlines from global sources' },
  { icon: Search,     color: '#a78bfa', nameAr: 'البحث على الإنترنت', nameEn: 'Web Search',       descAr: 'البحث عن أخبار ومعلومات حديثة',             descEn: 'Search for recent news and information' },
  { icon: Calculator, color: '#fb923c', nameAr: 'الحاسبة',           nameEn: 'Calculator',       descAr: 'حل العمليات الحسابية والرياضية',            descEn: 'Solve mathematical expressions' },
];

// Small uppercase section label
const SectionLabel = ({ children }) => (
  <p style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.03em', textTransform: 'uppercase', color: 'var(--text-secondary)', margin: '0.25rem 0' }}>
    {children}
  </p>
);

// Compact collapsible settings row: shows the current value, hides options until opened.
const AccordionRow = ({ icon, label, value, open, onToggle, children }) => (
  <div style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
    <button
      onClick={onToggle}
      aria-expanded={open}
      style={{ width: '100%', padding: '0.65rem 0.8rem', background: 'var(--input-bg)', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', fontFamily: 'inherit', color: 'var(--text-primary)' }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.86rem', fontWeight: 500 }}>
        {icon} {label}
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
        {value && <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</span>}
        <ChevronDown size={15} style={{ flexShrink: 0, color: 'var(--text-secondary)', transition: 'transform 0.2s', transform: open ? 'rotate(180deg)' : 'none' }} />
      </span>
    </button>
    {open && (
      <div style={{ padding: '0.75rem 0.8rem', borderTop: '1px solid var(--border-color)', animation: 'fadeIn 0.15s ease' }}>
        {children}
      </div>
    )}
  </div>
);

function passwordStrength(pw) {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 10) score++;
  if (/[0-9]/.test(pw) && /[a-zA-Z]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return score; // 0..4
}

export default function SideMenu({ onClose }) {
  const { currentUser, dbUser, isPlatformAdmin, logout, updateUsername, updatePhoto, deleteAccount, getGmailAuthUrl, getGmailStatus, disconnectGmail } = useAuth();
  const { lang, setLang, theme, setTheme, t, defaultModel, setDefaultModel, fontScale, setFontScale } = useSettings();
  const navigate = useNavigate();

  const [activeTab, setActiveTab] = useState('profile');
  const panelRef = useRef(null);

  // Play the slide-out animation, then actually unmount via onClose
  const [closing, setClosing] = useState(false);
  const closeTimer = useRef(null);
  const requestClose = useCallback(() => {
    setClosing(prev => {
      if (prev) return prev;
      closeTimer.current = setTimeout(() => onClose(), 240);
      return true;
    });
  }, [onClose]);
  useEffect(() => () => clearTimeout(closeTimer.current), []);

  // Gmail state
  const [gmailConnected, setGmailConnected] = useState(false);
  const [gmailEmail, setGmailEmail] = useState('');
  const [gmailLoading, setGmailLoading] = useState(false);
  const [gmailStatusLoading, setGmailStatusLoading] = useState(true);
  const [gmailError, setGmailError] = useState('');

  // Settings accordion: which row is expanded (null = all collapsed)
  const [openSetting, setOpenSetting] = useState(null);
  const toggleSetting = (key) => setOpenSetting(prev => (prev === key ? null : key));

  // Settings "saved" flash
  const [savedFlash, setSavedFlash] = useState(false);
  const savedTimer = useRef(null);
  const flashSaved = () => {
    setSavedFlash(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSavedFlash(false), 1500);
  };

  useEffect(() => {
    async function fetchGmailStatus() {
      try {
        const status = await getGmailStatus();
        setGmailConnected(status.connected);
        setGmailEmail(status.email || '');
      } catch { /* ignore */ }
      finally { setGmailStatusLoading(false); }
    }
    fetchGmailStatus();
  }, []);

  // Close on Escape + lock background scroll while open
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') requestClose(); };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [requestClose]);

  // Basic focus trap inside the panel
  const onPanelKeyDown = (e) => {
    if (e.key !== 'Tab') return;
    const nodes = panelRef.current?.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (!nodes) return;
    const list = Array.from(nodes).filter(el => !el.disabled && el.offsetParent !== null);
    if (!list.length) return;
    const first = list[0], last = list[list.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  async function handleConnectGmail() {
    try {
      setGmailLoading(true);
      setGmailError('');
      const url = await getGmailAuthUrl();
      if (url) window.location.href = url;
      else setGmailError(t('تعذّر بدء الربط', 'Could not start linking'));
    } catch {
      setGmailError(t('فشل ربط Gmail، حاول مجدداً', 'Failed to connect Gmail, try again'));
    }
    finally { setGmailLoading(false); }
  }

  async function handleDisconnectGmail() {
    try {
      setGmailLoading(true);
      setGmailError('');
      await disconnectGmail();
      setGmailConnected(false);
      setGmailEmail('');
    } catch {
      setGmailError(t('فشل قطع الاتصال، حاول مجدداً', 'Failed to disconnect, try again'));
    }
    finally { setGmailLoading(false); }
  }

  // Username edit state
  const [editingUsername, setEditingUsername] = useState(false);
  const [newUsername, setNewUsername] = useState(dbUser?.username || '');
  const [usernameLoading, setUsernameLoading] = useState(false);
  const [usernameError, setUsernameError] = useState('');
  const [usernameSuccess, setUsernameSuccess] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState('');

  // Delete account state
  const [showDeleteSection, setShowDeleteSection] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  // Password change state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState(false);
  const [pwVisible, setPwVisible] = useState({ current: false, new: false, confirm: false });

  async function handleSaveUsername() {
    if (newUsername.trim().length < 2) {
      return setUsernameError(t('الاسم يجب أن يكون حرفين على الأقل', 'Name must be at least 2 characters'));
    }
    try {
      setUsernameLoading(true);
      setUsernameError('');
      setUsernameSuccess(false);
      await updateUsername(newUsername.trim());
      setUsernameSuccess(true);
      setEditingUsername(false);
      setTimeout(() => setUsernameSuccess(false), 3000);
    } catch {
      setUsernameError(t('فشل تحديث الاسم', 'Failed to update name'));
    } finally {
      setUsernameLoading(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPwError('');
    setPwSuccess(false);
    if (newPassword !== confirmPassword) return setPwError(t('كلمات المرور الجديدة غير متطابقة', 'New passwords do not match'));
    if (newPassword.length < 6) return setPwError(t('كلمة المرور يجب أن تكون 6 أحرف على الأقل', 'Password must be at least 6 characters'));
    try {
      setPwLoading(true);
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updatePassword(currentUser, newPassword);
      setPwSuccess(true);
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
      setTimeout(() => { setPwSuccess(false); setShowPasswordForm(false); }, 2500);
    } catch (err) {
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setPwError(t('كلمة المرور الحالية غير صحيحة', 'Current password is incorrect'));
      } else {
        setPwError(err.message);
      }
    } finally {
      setPwLoading(false);
    }
  }

  const CONFIRM_WORD = lang === 'ar' ? 'حذف' : 'DELETE';

  async function handleDeleteAccount(e) {
    e.preventDefault();
    if (deleteConfirmText !== CONFIRM_WORD) return;
    try {
      setDeleteLoading(true);
      setDeleteError('');
      await deleteAccount(deletePassword);
      navigate('/login');
    } catch (err) {
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setDeleteError(t('كلمة المرور غير صحيحة', 'Incorrect password'));
      } else {
        setDeleteError(err.message || t('فشل حذف الحساب', 'Failed to delete account'));
      }
    } finally {
      setDeleteLoading(false);
    }
  }

  const handleLogout = async () => { await logout(); onClose(); navigate('/login'); };

  function handlePhotoChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    if (file.size > 2 * 1024 * 1024) {
      return setPhotoError(t('الصورة يجب أن تكون أقل من 2MB', 'Image must be less than 2MB'));
    }
    setPhotoLoading(true);
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try { await updatePhoto(ev.target.result); }
      catch { setPhotoError(t('فشل رفع الصورة', 'Failed to upload photo')); }
      finally { setPhotoLoading(false); }
    };
    reader.readAsDataURL(file);
  }

  const toolsCount = BUILTIN_TOOLS.length + (gmailConnected ? 1 : 0);
  const pwScore = passwordStrength(newPassword);
  const STRENGTH = [
    { labelAr: 'ضعيفة',  labelEn: 'Weak',   color: '#ef4444' },
    { labelAr: 'مقبولة', labelEn: 'Fair',   color: '#f59e0b' },
    { labelAr: 'جيدة',   labelEn: 'Good',   color: '#3b82f6' },
    { labelAr: 'قوية',   labelEn: 'Strong', color: '#10b981' },
  ];

  // Small pill button style for the settings accordion
  const pill = (active) => ({
    padding: '0.4rem 0.7rem', borderRadius: '999px', fontFamily: 'inherit', fontWeight: 500, fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.15s',
    border: `1px solid ${active ? 'var(--primary-color)' : 'var(--border-color)'}`,
    background: active ? 'rgba(59,130,246,0.12)' : 'var(--input-bg)',
    color: active ? 'var(--primary-color)' : 'var(--text-primary)',
    display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
  });
  const THEME_OPTS = [
    { value: 'light',  label: t('فاتح', 'Light'),  icon: <Sun size={14} /> },
    { value: 'dark',   label: t('غامق', 'Dark'),   icon: <Moon size={14} /> },
    { value: 'system', label: t('تلقائي', 'Auto'), icon: <Monitor size={14} /> },
  ];
  const FONT_OPTS = [
    { value: 'sm', label: t('صغير', 'Small') },
    { value: 'md', label: t('متوسط', 'Medium') },
    { value: 'lg', label: t('كبير', 'Large') },
  ];

  const tabs = [
    { key: 'profile',  label: t('الحساب الشخصي', 'Account'),  icon: <User size={18} /> },
    { key: 'tools',    label: t('الأدوات', 'Tools'),           icon: <Wrench size={18} />, badge: toolsCount },
    { key: 'settings', label: t('الضبط', 'Settings'),         icon: <Settings size={18} /> },
  ];

  return (
    <>
      {/* Backdrop */}
      <div onClick={requestClose} style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)', zIndex: 998, animation: `${closing ? 'backdropOut' : 'backdropIn'} 0.24s ease forwards` }} />

      {/* Panel */}
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        onKeyDown={onPanelKeyDown}
        style={{
          position: 'fixed', top: 0,
          [lang === 'ar' ? 'left' : 'right']: 0,
          width: '360px', maxWidth: '100vw', height: '100dvh',
          backgroundColor: 'var(--surface-color)',
          borderRight: lang === 'ar' ? 'none' : '1px solid var(--border-color)',
          borderLeft: lang === 'ar' ? '1px solid var(--border-color)' : 'none',
          zIndex: 999, display: 'flex', flexDirection: 'column',
          animation: `${closing ? 'slideOut' : 'slideIn'} 0.24s ease forwards`, outline: 'none',
          boxShadow: lang === 'ar' ? '8px 0 32px rgba(0,0,0,0.3)' : '-8px 0 32px rgba(0,0,0,0.3)',
        }}>

        {/* Header */}
        <div style={{ padding: '1.1rem 1.25rem', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontWeight: '600', fontSize: '1rem' }}>{tabs.find(tb => tb.key === activeTab)?.label}</span>
          <button
            onClick={requestClose}
            aria-label={t('إغلاق', 'Close')}
            style={{ width: '40px', height: '40px', borderRadius: 'var(--radius-md)', background: 'var(--input-bg)', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'background 0.2s' }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(127,127,127,0.18)'}
            onMouseLeave={e => e.currentTarget.style.background = 'var(--input-bg)'}
          >
            <X size={22} />
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)' }}>
          {tabs.map(tb => (
            <button key={tb.key} onClick={() => setActiveTab(tb.key)} style={{
              flex: 1, padding: '0.75rem 0.5rem', background: 'none', border: 'none', cursor: 'pointer',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.25rem',
              fontSize: '0.75rem', fontFamily: 'inherit', position: 'relative',
              color: activeTab === tb.key ? 'var(--primary-color)' : 'var(--text-secondary)',
              borderBottom: activeTab === tb.key ? '2px solid var(--primary-color)' : '2px solid transparent',
              transition: 'all 0.2s',
            }}>
              <span style={{ position: 'relative' }}>
                {tb.icon}
                {tb.badge > 0 && (
                  <span style={{ position: 'absolute', top: '-6px', insetInlineEnd: '-10px', minWidth: '16px', height: '16px', padding: '0 4px', borderRadius: '999px', background: 'var(--primary-color)', color: '#fff', fontSize: '0.62rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', lineHeight: 1 }}>
                    {tb.badge}
                  </span>
                )}
              </span>
              {tb.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem' }}>

          {/* ── Profile Tab ── */}
          {activeTab === 'profile' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

              {/* Avatar + email + meta */}
              <div style={{ padding: '1.25rem', backgroundColor: 'var(--input-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ position: 'relative', flexShrink: 0 }}>
                    {dbUser?.photo_url ? (
                      <img src={dbUser.photo_url} alt="avatar" style={{ width: '56px', height: '56px', borderRadius: '50%', objectFit: 'cover' }} />
                    ) : (
                      <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: 'var(--primary-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem', fontWeight: '700', color: 'white' }}>
                        {(dbUser?.username?.[0] || currentUser?.email?.[0])?.toUpperCase()}
                      </div>
                    )}
                    <label style={{ position: 'absolute', bottom: '-2px', insetInlineEnd: '-2px', width: '24px', height: '24px', borderRadius: '50%', backgroundColor: 'var(--primary-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', border: '2px solid var(--surface-color)' }} title={t('تغيير الصورة', 'Change photo')}>
                      {photoLoading ? <RefreshCw size={12} color="white" style={{ animation: 'spin 1s linear infinite' }} /> : <Pencil size={12} color="white" />}
                      <input type="file" accept="image/*" hidden onChange={handlePhotoChange} />
                    </label>
                  </div>
                  <div style={{ overflow: 'hidden', flex: 1 }}>
                    <p style={{ fontWeight: '600', fontSize: '0.98rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {dbUser?.username || currentUser?.email}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', direction: 'ltr' }}>
                        {currentUser?.email}
                      </p>
                      {currentUser?.emailVerified && <BadgeCheck size={14} color="var(--success-color)" style={{ flexShrink: 0 }} />}
                    </div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginTop: '0.15rem' }}>
                      {isPlatformAdmin ? t('مدير النظام', 'System Admin') : t('مستخدم', 'User')}
                    </p>
                  </div>
                </div>

                {photoError && <p style={{ color: 'var(--danger-color)', fontSize: '0.8rem', marginTop: '0.6rem' }}>{photoError}</p>}

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.85rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '0.76rem' }}>
                  <span>{t('تاريخ الإنشاء:', 'Joined:')}</span>
                  <span>{dbUser?.created_at ? new Date(dbUser.created_at).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US') : '—'}</span>
                </div>
              </div>

              {/* ── Username edit ── */}
              <div>
                <SectionLabel>{t('الاسم', 'Name')}</SectionLabel>
                <div style={{ padding: '1rem', backgroundColor: 'var(--input-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: editingUsername ? '0.75rem' : 0 }}>
                    <div>
                      <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '0.15rem' }}>{t('اسم المستخدم', 'Username')}</p>
                      {!editingUsername && (
                        <p style={{ fontWeight: '500', fontSize: '0.95rem' }}>
                          {dbUser?.username || <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>{t('لم يتم التعيين', 'Not set')}</span>}
                        </p>
                      )}
                    </div>
                    {!editingUsername && (
                      <button
                        onClick={() => { setEditingUsername(true); setNewUsername(dbUser?.username || ''); setUsernameError(''); setUsernameSuccess(false); }}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary-color)', display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.82rem', fontFamily: 'inherit' }}
                      >
                        <Pencil size={14} /> {t('تعديل', 'Edit')}
                      </button>
                    )}
                  </div>
                  {editingUsername && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                      <input
                        type="text" className="input-field"
                        value={newUsername} onChange={e => setNewUsername(e.target.value)}
                        placeholder={t('أدخل الاسم الجديد', 'Enter new name')}
                        style={{ fontSize: '0.9rem' }} autoFocus
                      />
                      {usernameError && <p style={{ color: 'var(--danger-color)', fontSize: '0.8rem' }}>{usernameError}</p>}
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button onClick={handleSaveUsername} disabled={usernameLoading} className="btn btn-primary" style={{ flex: 1, fontSize: '0.85rem', padding: '0.5rem' }}>
                          <Check size={14} /> {usernameLoading ? t('جاري الحفظ...', 'Saving...') : t('حفظ', 'Save')}
                        </button>
                        <button onClick={() => setEditingUsername(false)} className="btn btn-secondary" style={{ flex: 1, fontSize: '0.85rem', padding: '0.5rem' }}>
                          {t('إلغاء', 'Cancel')}
                        </button>
                      </div>
                    </div>
                  )}
                  {usernameSuccess && <p style={{ color: 'var(--success-color)', fontSize: '0.82rem', marginTop: '0.4rem' }}>✓ {t('تم تحديث الاسم', 'Name updated')}</p>}
                </div>
              </div>

              {/* ── Security ── */}
              <div>
                <SectionLabel>{t('الأمان', 'Security')}</SectionLabel>
                <div style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                  <button
                    onClick={() => { setShowPasswordForm(v => !v); setPwError(''); setPwSuccess(false); }}
                    style={{ width: '100%', padding: '0.9rem 1rem', background: 'var(--input-bg)', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontFamily: 'inherit', color: 'var(--text-primary)', fontSize: '0.9rem', fontWeight: '500' }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <KeyRound size={16} color="var(--primary-color)" />
                      {t('تغيير كلمة المرور', 'Change Password')}
                    </span>
                    {showPasswordForm ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>

                  {showPasswordForm && (
                    <form onSubmit={handleChangePassword} style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', borderTop: '1px solid var(--border-color)' }}>
                      {[
                        { id: 'current', label: t('كلمة المرور الحالية', 'Current Password'), value: currentPassword, set: setCurrentPassword },
                        { id: 'new',     label: t('كلمة المرور الجديدة', 'New Password'),     value: newPassword,     set: setNewPassword     },
                        { id: 'confirm', label: t('تأكيد كلمة المرور الجديدة', 'Confirm New Password'), value: confirmPassword, set: setConfirmPassword },
                      ].map(field => (
                        <div key={field.id}>
                          <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.3rem' }}>{field.label}</label>
                          <div style={{ position: 'relative' }}>
                            <input
                              type={pwVisible[field.id] ? 'text' : 'password'}
                              className="input-field" dir="ltr" required
                              value={field.value} onChange={e => field.set(e.target.value)}
                              placeholder="••••••••"
                              style={{ fontSize: '0.9rem', paddingInlineEnd: '2.5rem', width: '100%' }}
                            />
                            <button
                              type="button"
                              onClick={() => setPwVisible(v => ({ ...v, [field.id]: !v[field.id] }))}
                              aria-label={pwVisible[field.id] ? t('إخفاء كلمة المرور', 'Hide password') : t('إظهار كلمة المرور', 'Show password')}
                              tabIndex={-1}
                              style={{ position: 'absolute', top: '50%', insetInlineEnd: '0.6rem', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex', padding: '0.2rem' }}
                            >
                              {pwVisible[field.id] ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                          </div>
                          {field.id === 'new' && newPassword && (
                            <div style={{ marginTop: '0.5rem' }}>
                              <div style={{ display: 'flex', gap: '0.25rem' }}>
                                {[0, 1, 2, 3].map(i => (
                                  <div key={i} style={{ flex: 1, height: '4px', borderRadius: '999px', background: i < pwScore ? STRENGTH[pwScore - 1].color : 'var(--border-color)', transition: 'background 0.2s' }} />
                                ))}
                              </div>
                              {pwScore > 0 && (
                                <p style={{ fontSize: '0.72rem', color: STRENGTH[pwScore - 1].color, marginTop: '0.25rem' }}>
                                  {t(STRENGTH[pwScore - 1].labelAr, STRENGTH[pwScore - 1].labelEn)}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                      {pwError   && <p style={{ color: 'var(--danger-color)',  fontSize: '0.82rem' }}>{pwError}</p>}
                      {pwSuccess && <p style={{ color: 'var(--success-color)', fontSize: '0.82rem' }}>✓ {t('تم تغيير كلمة المرور بنجاح', 'Password changed successfully')}</p>}
                      <button type="submit" disabled={pwLoading} className="btn btn-primary" style={{ fontSize: '0.9rem' }}>
                        {pwLoading ? t('جاري الحفظ...', 'Saving...') : t('حفظ كلمة المرور', 'Save Password')}
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* Admin link */}
              {isPlatformAdmin && (
                <button onClick={() => { onClose(); navigate('/admin'); }} className="btn btn-secondary" style={{ width: '100%', color: '#a78bfa', borderColor: '#a78bfa' }}>
                  <Shield size={16} /> {t('لوحة الإدارة', 'Admin Panel')}
                </button>
              )}

              {/* ── Delete Account ── */}
              {!isPlatformAdmin && (
                <div>
                  <SectionLabel>{t('منطقة الخطر', 'Danger Zone')}</SectionLabel>
                  <div style={{ border: '1px solid var(--danger-color)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                    <button
                      onClick={() => { setShowDeleteSection(v => !v); setDeleteError(''); setDeletePassword(''); setDeleteConfirmText(''); }}
                      style={{ width: '100%', padding: '0.9rem 1rem', background: 'rgba(239,68,68,0.06)', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontFamily: 'inherit', color: 'var(--danger-color)', fontSize: '0.9rem', fontWeight: '500' }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Trash2 size={16} />
                        {t('حذف الحساب', 'Delete Account')}
                      </span>
                      {showDeleteSection ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>

                    {showDeleteSection && (
                      <form onSubmit={handleDeleteAccount} style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem', borderTop: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.04)' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', padding: '0.75rem', background: 'rgba(239,68,68,0.1)', borderRadius: 'var(--radius-sm)' }}>
                          <AlertTriangle size={16} color="var(--danger-color)" style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                          <p style={{ color: 'var(--danger-color)', fontSize: '0.82rem', lineHeight: '1.5' }}>
                            {t(
                              'سيتم حذف حسابك وجميع بياناتك (المحادثات والوكلاء) بشكل نهائي ولا يمكن التراجع.',
                              'Your account and all data (chats, agents) will be permanently deleted and cannot be undone.'
                            )}
                          </p>
                        </div>

                        <div>
                          <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.3rem' }}>
                            {t('كلمة المرور للتأكيد', 'Password to confirm')}
                          </label>
                          <input
                            type="password" className="input-field" dir="ltr" required
                            value={deletePassword} onChange={e => setDeletePassword(e.target.value)}
                            placeholder="••••••••" style={{ fontSize: '0.9rem' }}
                          />
                        </div>

                        <div>
                          <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', display: 'block', marginBottom: '0.3rem' }}>
                            {t(`اكتب "${CONFIRM_WORD}" للتأكيد`, `Type "${CONFIRM_WORD}" to confirm`)}
                          </label>
                          <input
                            type="text" className="input-field" required dir="ltr"
                            value={deleteConfirmText} onChange={e => setDeleteConfirmText(e.target.value)}
                            placeholder={CONFIRM_WORD} style={{ fontSize: '0.9rem' }}
                          />
                        </div>

                        {deleteError && <p style={{ color: 'var(--danger-color)', fontSize: '0.82rem' }}>{deleteError}</p>}

                        <button
                          type="submit"
                          disabled={deleteLoading || deleteConfirmText !== CONFIRM_WORD || !deletePassword}
                          style={{
                            padding: '0.6rem', borderRadius: 'var(--radius-md)', border: 'none', cursor: deleteConfirmText === CONFIRM_WORD && deletePassword ? 'pointer' : 'not-allowed',
                            background: deleteConfirmText === CONFIRM_WORD && deletePassword ? 'var(--danger-color)' : 'rgba(239,68,68,0.3)',
                            color: 'white', fontFamily: 'inherit', fontWeight: '600', fontSize: '0.9rem',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
                            transition: 'all 0.2s', opacity: deleteConfirmText === CONFIRM_WORD && deletePassword ? 1 : 0.85,
                          }}
                        >
                          <Trash2 size={15} />
                          {deleteLoading ? t('جاري الحذف...', 'Deleting...') : t('حذف حسابي نهائياً', 'Permanently Delete My Account')}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Tools Tab ── */}
          {activeTab === 'tools' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.82rem' }}>
                  {t('الأدوات المتاحة للوكيل الذكي', 'Tools available to the AI agent')}
                </p>
                <span style={{ fontSize: '0.72rem', fontWeight: 700, padding: '0.2rem 0.55rem', borderRadius: '999px', background: 'rgba(16,185,129,0.15)', color: 'var(--success-color)', flexShrink: 0 }}>
                  {t(`${toolsCount} مفعّلة`, `${toolsCount} active`)}
                </span>
              </div>

              {/* ── Connectable tools ── */}
              <SectionLabel>{t('أدوات قابلة للربط', 'Connectable')}</SectionLabel>
              <div style={{
                padding: '1rem', borderRadius: 'var(--radius-md)',
                border: `1px solid ${gmailConnected ? 'rgba(16,185,129,0.27)' : 'var(--border-color)'}`,
                backgroundColor: gmailConnected ? 'rgba(16,185,129,0.06)' : 'var(--input-bg)',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  <div style={{ flexShrink: 0, width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--surface-color)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Mail size={20} color="#ea4335" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontWeight: '600', fontSize: '0.9rem' }}>{t('البريد الإلكتروني', 'Gmail')}</p>
                    {gmailStatusLoading ? (
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>{t('جاري التحقق...', 'Checking...')}</p>
                    ) : gmailConnected ? (
                      <p style={{ color: 'var(--success-color)', fontSize: '0.75rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', direction: 'ltr' }}>
                        {gmailEmail || t('متصل', 'Connected')}
                      </p>
                    ) : (
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>{t('غير مربوط — اضغط للربط', 'Not connected')}</p>
                    )}
                  </div>
                  {!gmailStatusLoading && (
                    <span style={{
                      fontSize: '0.72rem', padding: '0.2rem 0.55rem', borderRadius: '999px', fontWeight: '600', flexShrink: 0,
                      backgroundColor: gmailConnected ? 'rgba(16,185,129,0.15)' : 'rgba(156,163,175,0.15)',
                      color: gmailConnected ? 'var(--success-color)' : 'var(--text-secondary)',
                    }}>
                      {gmailConnected ? t('نشط', 'Active') : t('غير نشط', 'Inactive')}
                    </span>
                  )}
                </div>

                {gmailError && <p style={{ color: 'var(--danger-color)', fontSize: '0.78rem', marginTop: '0.6rem' }}>{gmailError}</p>}

                {!gmailStatusLoading && (
                  <button
                    onClick={gmailConnected ? handleDisconnectGmail : handleConnectGmail}
                    disabled={gmailLoading}
                    style={{
                      marginTop: '0.85rem', width: '100%', padding: '0.55rem', borderRadius: 'var(--radius-md)',
                      border: `1px solid ${gmailConnected ? 'rgba(239,68,68,0.4)' : 'var(--primary-color)'}`,
                      backgroundColor: gmailConnected ? 'rgba(239,68,68,0.08)' : 'rgba(59,130,246,0.1)',
                      color: gmailConnected ? 'var(--danger-color)' : 'var(--primary-color)',
                      cursor: gmailLoading ? 'not-allowed' : 'pointer',
                      fontFamily: 'inherit', fontWeight: '600', fontSize: '0.82rem',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
                      transition: 'all 0.2s', opacity: gmailLoading ? 0.7 : 1,
                    }}
                  >
                    {gmailLoading
                      ? <><RefreshCw size={14} style={{ animation: 'spin 1s linear infinite' }} /> {t('جاري...', 'Loading...')}</>
                      : gmailConnected
                        ? <><Link2Off size={14} /> {t('قطع الاتصال', 'Disconnect')}</>
                        : <><Link2 size={14} /> {t('ربط حساب Gmail', 'Connect Gmail')}</>
                    }
                  </button>
                )}
              </div>

              {/* ── Built-in tools ── */}
              <SectionLabel>{t('أدوات مدمجة', 'Built-in')}</SectionLabel>
              {BUILTIN_TOOLS.map(tool => (
                <div key={tool.nameEn} style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.9rem 1rem', backgroundColor: 'var(--input-bg)', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)' }}>
                  <div style={{ flexShrink: 0, width: '36px', height: '36px', borderRadius: '50%', backgroundColor: 'var(--surface-color)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <tool.icon size={20} color={tool.color} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontWeight: '600', fontSize: '0.9rem' }}>{t(tool.nameAr, tool.nameEn)}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.78rem', marginTop: '0.15rem' }}>{t(tool.descAr, tool.descEn)}</p>
                  </div>
                  <CheckCircle2 size={18} color="var(--success-color)" style={{ flexShrink: 0 }} aria-label={t('نشط', 'Active')} />
                </div>
              ))}
            </div>
          )}

          {/* ── Settings Tab ── */}
          {activeTab === 'settings' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              {/* Saved flash */}
              <div style={{ minHeight: '1.1rem' }}>
                {savedFlash && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem', color: 'var(--success-color)', animation: 'fadeIn 0.2s ease' }}>
                    <Check size={14} /> {t('تم الحفظ', 'Saved')}
                  </span>
                )}
              </div>

              {/* Language */}
              <AccordionRow
                icon={<Globe size={15} color="var(--primary-color)" />}
                label={t('اللغة', 'Language')}
                value={lang === 'ar' ? 'العربية' : 'English'}
                open={openSetting === 'lang'}
                onToggle={() => toggleSetting('lang')}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {[{ value: 'ar', label: 'العربية' }, { value: 'en', label: 'English' }].map(opt => (
                    <button key={opt.value} onClick={() => { setLang(opt.value); flashSaved(); }} style={pill(lang === opt.value)}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </AccordionRow>

              {/* Theme */}
              <AccordionRow
                icon={<Sun size={15} color="var(--primary-color)" />}
                label={t('المظهر', 'Appearance')}
                value={THEME_OPTS.find(o => o.value === theme)?.label}
                open={openSetting === 'theme'}
                onToggle={() => toggleSetting('theme')}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {THEME_OPTS.map(opt => (
                    <button key={opt.value} onClick={() => { setTheme(opt.value); flashSaved(); }} style={pill(theme === opt.value)}>
                      {opt.icon} {opt.label}
                    </button>
                  ))}
                </div>
              </AccordionRow>

              {/* Font size */}
              <AccordionRow
                icon={<Type size={15} color="var(--primary-color)" />}
                label={t('حجم الخط', 'Font Size')}
                value={FONT_OPTS.find(o => o.value === fontScale)?.label}
                open={openSetting === 'font'}
                onToggle={() => toggleSetting('font')}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {FONT_OPTS.map(opt => (
                    <button key={opt.value} onClick={() => { setFontScale(opt.value); flashSaved(); }} style={pill(fontScale === opt.value)}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </AccordionRow>

              {/* Default model */}
              <AccordionRow
                icon={<Cpu size={15} color="var(--primary-color)" />}
                label={t('النموذج الافتراضي', 'Default model')}
                value={MODELS.find(m => m.value === defaultModel)?.label}
                open={openSetting === 'model'}
                onToggle={() => toggleSetting('model')}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                  {MODELS.map(m => (
                    <button key={m.value} onClick={() => { setDefaultModel(m.value); flashSaved(); }} title={t(m.descAr, m.descEn)} style={pill(defaultModel === m.value)}>
                      <Cpu size={14} /> {m.label}
                    </button>
                  ))}
                </div>
              </AccordionRow>

              {/* Service providers (M11): activate cloud models with your own API key */}
              <AccordionRow
                icon={<KeyRound size={15} color="var(--primary-color)" />}
                label={t('مزودو الخدمة', 'Service providers')}
                open={openSetting === 'providers'}
                onToggle={() => toggleSetting('providers')}
              >
                <ProviderKeys />
              </AccordionRow>

              {/* About */}
              <div style={{ marginTop: '0.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: 'var(--text-secondary)', fontSize: '0.78rem' }}>
                <Info size={14} />
                <span>AIZZAK · {t('الإصدار', 'Version')} {APP_VERSION}</span>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid var(--border-color)' }}>
          <button onClick={handleLogout} className="btn btn-secondary" style={{ width: '100%', color: 'var(--danger-color)', borderColor: 'var(--danger-color)' }}>
            <LogOut size={16} /> {t('تسجيل الخروج', 'Sign Out')}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes slideIn {
          from { transform: translateX(${lang === 'ar' ? '-100%' : '100%'}); }
          to   { transform: translateX(0); }
        }
        @keyframes slideOut {
          from { transform: translateX(0); }
          to   { transform: translateX(${lang === 'ar' ? '-100%' : '100%'}); }
        }
        @keyframes backdropIn  { from { opacity: 0; } to { opacity: 1; } }
        @keyframes backdropOut { from { opacity: 1; } to { opacity: 0; } }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes fadeIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
      `}</style>
    </>
  );
}
