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
    <div style={{ minHeight: '100vh', padding: '2rem', maxWidth: '1100px', margin: '0 auto', width: '100%' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ backgroundColor: 'var(--primary-color)', padding: '0.6rem', borderRadius: '50%', boxShadow: 'var(--shadow-glow)' }}><Shield size={24} color="white" /></div>
          <div>
            <h1 style={{ fontSize: '1.4rem', margin: 0 }}>{t('لوحة الإدارة', 'Admin Panel')}</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: 0 }}>{currentUser?.email}</p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button type="button" onClick={() => navigate('/')} className="btn btn-secondary">
            {lang === 'ar' ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
            {t('العودة للتطبيق', 'Back to app')}
          </button>
          <button type="button" onClick={logout} className="btn btn-secondary">{t('تسجيل الخروج', 'Sign out')}</button>
        </div>
      </header>

      <section className="glass-panel" style={{ padding: '1rem', marginBottom: '1rem' }}>
        <strong>{t('تم التحقق من صلاحية الإدارة من الخادم.', 'Administrative permission has been verified by the backend.')}</strong>
        <p className="rag-scope-note" style={{ marginTop: '0.45rem' }}>{t('تبويب المستخدمين مكتمل: الدليل والحضور والبحث والترقيم، وتفعيل/تعطيل مدقق، ومنح/سحب الأدوار بمسارين منفصلين، والحذف النهائي. ومراقبة النظام تقرأ قياسات حيّة من الخادم الذي ردّ على الطلب. ومزودو الخدمة يعرضون جدول التوجيه الفعليّ ومفاتيح المنصّة مع اختبارٍ حيّ. تبقى إعدادات الاسترجاع مجمّدة بقرار منتج.', 'The Users tab is complete: server-backed directory, presence, search and paging, audited enable/disable, separate role routes, and permanent deletion. System Monitor reads live readings from the host that answered. Service Providers shows the real routing table and the platform keys, with a live probe. Retrieval settings remain frozen by product decision.')}</p>
      </section>

      <nav className="admin-tabs" role="tablist" aria-label={t('أقسام لوحة الإدارة', 'Admin panel sections')}>
        {TABS.map(({ id, icon: Icon, ar, en }) => <button key={id} type="button" role="tab" aria-selected={activeTab === id} className={`admin-tab${activeTab === id ? ' active' : ''}`} onClick={() => setActiveTab(id)}><Icon size={16} /><span>{t(ar, en)}</span></button>)}
      </nav>

      <section className="glass-panel" style={{ padding: '1.5rem' }}>
        <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: 0 }}><TabIcon size={20} /> {t(tab.ar, tab.en)}</h2>
        {activeTab === 'users' && <PlatformUsersPanel t={t} />}
        {activeTab === 'monitor' && <PlatformSystemPanel t={t} />}
        {activeTab === 'providers' && <PlatformProvidersPanel t={t} />}
        {/* A section whose contracts have all landed shows nothing here — an
            empty "waiting on backend" list reads as a section that is still
            waiting, which is precisely what it no longer is. */}
        {tab.capabilities.length > 0 && <>
          <p className="rag-scope-note">{t(activeTab === 'users' ? 'الإجراءات الحساسة التالية تبقى غير متاحة إلى أن تكتمل عقودها.' : 'سيُفعّل هذا القسم تلقائيًا بعد توفر المتطلبات التالية في عقد AIZZAK.', activeTab === 'users' ? 'The following sensitive actions remain unavailable until their contracts are complete.' : 'This section will be enabled when these AIZZAK contract requirements are available.')}</p>
          <div style={{ display: 'grid', gap: '0.65rem', marginTop: '1rem' }}>{tab.capabilities.map((capabilityId) => <div key={capabilityId} style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', alignItems: 'center', padding: '0.75rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}><AdminPendingAction capabilityId={capabilityId} /><button type="button" disabled className="btn btn-secondary rag-disabled-action">{t('غير متاح', 'Unavailable')}</button></div>)}</div>
        </>}
      </section>
    </div>
  );
}
