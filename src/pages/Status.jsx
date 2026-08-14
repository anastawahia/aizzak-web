import { useSettings } from '../contexts/SettingsContext';
import AppHeader from '../components/AppHeader';
import AppFooter from '../components/AppFooter';

const services = [
  { name: { ar: 'واجهة التطبيق', en: 'Application UI' }, status: 'operational' },
  { name: { ar: 'خادم API', en: 'API Server' }, status: 'operational' },
  { name: { ar: 'وكلاء الذكاء الاصطناعي', en: 'AI Agents' }, status: 'operational' },
  { name: { ar: 'المصادقة وتسجيل الدخول', en: 'Authentication & Login' }, status: 'operational' },
  { name: { ar: 'قاعدة البيانات', en: 'Database' }, status: 'operational' },
  { name: { ar: 'تكامل Gmail', en: 'Gmail Integration' }, status: 'operational' },
  { name: { ar: 'الإشعارات', en: 'Notifications' }, status: 'operational' },
];

const statusConfig = {
  operational: {
    label: { ar: 'يعمل بشكل طبيعي', en: 'Operational' },
    color: '#22c55e',
    bg: 'rgba(34,197,94,0.1)',
    dot: '#22c55e',
  },
  degraded: {
    label: { ar: 'أداء منخفض', en: 'Degraded Performance' },
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.1)',
    dot: '#f59e0b',
  },
  outage: {
    label: { ar: 'انقطاع في الخدمة', en: 'Service Outage' },
    color: '#ef4444',
    bg: 'rgba(239,68,68,0.1)',
    dot: '#ef4444',
  },
};

const incidents = [
  {
    date: '2026-06-01',
    title: { ar: 'صيانة مجدولة — ترقية قاعدة البيانات', en: 'Scheduled Maintenance — Database Upgrade' },
    detail: { ar: 'تمت الصيانة بنجاح دون أي تأثير على المستخدمين.', en: 'Maintenance completed successfully with no impact on users.' },
    resolved: true,
  },
  {
    date: '2026-05-18',
    title: { ar: 'بطء في استجابة وكلاء الذكاء الاصطناعي', en: 'AI Agent Response Slowdown' },
    detail: { ar: 'تم رصد بطء في الاستجابة لمدة 22 دقيقة وتم حله بشكل كامل.', en: 'Response slowdown detected for 22 minutes and fully resolved.' },
    resolved: true,
  },
];

export default function Status() {
  const { t, lang } = useSettings();

  const allOperational = services.every(s => s.status === 'operational');

  return (
    <div style={{ minHeight: '100vh', padding: '1rem', maxWidth: '780px', margin: '0 auto', width: '100%' }}>

      <AppHeader variant="plain" />

      {/* Title */}
      <div style={{ marginTop: '1.5rem', marginBottom: '0.75rem' }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: '700' }}>{t('حالة الخدمة', 'System Status')}</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
          {t('آخر تحديث: يونيو 2026', 'Last updated: June 14, 2026')}
        </p>
      </div>

      <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '2rem 0' }} />

      {/* Overall status banner */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '0.75rem',
        padding: '1rem 1.25rem', borderRadius: 'var(--radius-lg)',
        backgroundColor: allOperational ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.08)',
        border: `1px solid ${allOperational ? 'rgba(34,197,94,0.3)' : 'rgba(239,68,68,0.3)'}`,
        marginBottom: '2rem',
      }}>
        <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: allOperational ? '#22c55e' : '#ef4444', flexShrink: 0 }} />
        <span style={{ fontWeight: '600', color: allOperational ? '#22c55e' : '#ef4444', fontSize: '1rem' }}>
          {allOperational
            ? t('جميع الأنظمة تعمل بشكل طبيعي', 'All Systems Operational')
            : t('بعض الأنظمة تواجه مشكلات', 'Some Systems Are Experiencing Issues')}
        </span>
      </div>

      {/* Services list */}
      <h2 style={{ fontSize: '1.05rem', fontWeight: '600', marginBottom: '1rem' }}>
        {t('حالة الخدمات', 'Services Status')}
      </h2>
      <div className="glass-panel" style={{ borderRadius: 'var(--radius-lg)', overflow: 'hidden', marginBottom: '2.5rem' }}>
        {services.map((service, i) => {
          const cfg = statusConfig[service.status];
          return (
            <div
              key={i}
              style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                padding: '0.9rem 1.25rem',
                borderBottom: i < services.length - 1 ? '1px solid var(--border-color)' : 'none',
              }}
            >
              <span style={{ fontSize: '0.95rem' }}>{lang === 'ar' ? service.name.ar : service.name.en}</span>
              <span style={{
                display: 'flex', alignItems: 'center', gap: '0.4rem',
                fontSize: '0.8rem', fontWeight: '500',
                color: cfg.color,
                backgroundColor: cfg.bg,
                padding: '0.25rem 0.75rem',
                borderRadius: '1rem',
              }}>
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: cfg.dot }} />
                {lang === 'ar' ? cfg.label.ar : cfg.label.en}
              </span>
            </div>
          );
        })}
      </div>

      {/* Incident history */}
      <h2 style={{ fontSize: '1.05rem', fontWeight: '600', marginBottom: '1rem' }}>
        {t('سجل الحوادث', 'Incident History')}
      </h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {incidents.map((inc, i) => (
          <div key={i} className="glass-panel" style={{ padding: '1.1rem 1.25rem', borderRadius: 'var(--radius-lg)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <span style={{ fontSize: '0.95rem', fontWeight: '500' }}>
                {lang === 'ar' ? inc.title.ar : inc.title.en}
              </span>
              <span style={{
                fontSize: '0.75rem', fontWeight: '500',
                color: inc.resolved ? '#22c55e' : '#ef4444',
                backgroundColor: inc.resolved ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                padding: '0.2rem 0.6rem', borderRadius: '1rem',
              }}>
                {inc.resolved ? t('تم الحل', 'Resolved') : t('جارٍ المعالجة', 'In Progress')}
              </span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
              {lang === 'ar' ? inc.detail.ar : inc.detail.en}
            </p>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem', opacity: 0.7 }}>
              {new Date(inc.date).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
        ))}
      </div>

      {/* Footer */}
      <AppFooter variant="page" />
    </div>
  );
}
