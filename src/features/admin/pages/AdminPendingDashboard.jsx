import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, ArrowLeft, ArrowRight, KeyRound, Shield, SlidersHorizontal, Users } from 'lucide-react';
import { useAuth } from '../../../contexts/AuthContext';
import { useSettings } from '../../../contexts/SettingsContext';
import AdminPendingAction from '../components/AdminPendingAction';
import PlatformProvidersPanel from '../components/PlatformProvidersPanel';
import PlatformSystemPanel from '../components/PlatformSystemPanel';
import PlatformUsersPanel from '../components/PlatformUsersPanel';

const TABS = [
  { id: 'users', icon: Users, ar: 'المستخدمون', en: 'Users', capabilities: ['BE-ADM-013'] },
  { id: 'monitor', icon: Activity, ar: 'مراقبة النظام', en: 'System Monitor', capabilities: [] },
  { id: 'config', icon: SlidersHorizontal, ar: 'إعدادات الاسترجاع', en: 'Retrieval Config', capabilities: ['BE-ADM-008', 'BE-ADM-009', 'BE-ADM-013'] },
  { id: 'providers', icon: KeyRound, ar: 'مزودو الخدمة', en: 'Service Providers', capabilities: [] },
];

export default function AdminPendingDashboard() {
  const { currentUser, logout } = useAuth();
  const { t, lang } = useSettings();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('users');
  const tab = TABS.find((item) => item.id === activeTab) ?? TABS[0];
  const TabIcon = tab.icon;

  return (
    <main className="admin-page">
      <header className="admin-page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div className="admin-page-mark"><Shield size={24} /></div>
          <div>
            <h1 style={{ fontSize: '1.4rem', margin: 0 }}>{t('لوحة الإدارة', 'Admin Panel')}</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: 0 }}>{currentUser?.email}</p>
          </div>
        </div>
        <div className="admin-page-actions">
          <button type="button" onClick={() => navigate('/')} className="btn btn-secondary">
            {lang === 'ar' ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
            {t('العودة للتطبيق', 'Back to app')}
          </button>
          <button type="button" onClick={logout} className="btn admin-signout">{t('تسجيل الخروج', 'Sign out')}</button>
        </div>
      </header>

      <nav className="admin-tabs" role="tablist" aria-label={t('أقسام لوحة الإدارة', 'Admin panel sections')}>
        {TABS.map(({ id, icon: Icon, ar, en }) => <button key={id} type="button" role="tab" aria-selected={activeTab === id} className={`admin-tab${activeTab === id ? ' active' : ''}`} onClick={() => setActiveTab(id)}><Icon size={16} /><span>{t(ar, en)}</span></button>)}
      </nav>

      <div className="admin-page-content">
        {activeTab === 'users' && <PlatformUsersPanel t={t} lang={lang} />}
        {activeTab === 'monitor' && <PlatformSystemPanel t={t} />}
        {activeTab === 'providers' && <PlatformProvidersPanel t={t} />}
        {activeTab === 'config' && (
          <section className="glass-panel admin-pending-panel">
            <div className="admin-section-title">
              <span><TabIcon size={18} /> {t(tab.ar, tab.en)}</span>
              <span className="admin-section-badge">{t('قيد التجهيز', 'Coming soon')}</span>
            </div>
            <p className="rag-scope-note">
              {t('سيُفعّل هذا القسم بعد اكتمال عقود إعدادات الاسترجاع في الخادم.', 'This section will be enabled when the retrieval configuration contracts are available.')}
            </p>
            <div className="admin-pending-list">
              {tab.capabilities.map((capabilityId) => (
                <div key={capabilityId} className="admin-pending-row">
                  <AdminPendingAction capabilityId={capabilityId} />
                  <button type="button" disabled className="btn btn-secondary rag-disabled-action">{t('غير متاح', 'Unavailable')}</button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
