import { useState } from 'react';
import { useSettings } from '../contexts/SettingsContext';
import { Mail, MessageSquare, Shield, FileText, Loader2 } from 'lucide-react';
import AppHeader from '../components/AppHeader';
import AppFooter from '../components/AppFooter';
import { submitContact } from '../api';

const topics = [
  { value: 'general', label: { ar: 'استفسار عام', en: 'General Inquiry' } },
  { value: 'support', label: { ar: 'الدعم الفني', en: 'Technical Support' } },
  { value: 'billing', label: { ar: 'الفواتير والاشتراكات', en: 'Billing & Subscriptions' } },
  { value: 'security', label: { ar: 'الإبلاغ عن مشكلة أمنية', en: 'Report a Security Issue' } },
  { value: 'privacy', label: { ar: 'الخصوصية والبيانات', en: 'Privacy & Data' } },
  { value: 'other', label: { ar: 'أخرى', en: 'Other' } },
];

const channels = [
  {
    icon: Mail,
    title: { ar: 'البريد الإلكتروني', en: 'Email' },
    detail: 'support@aizzak.com',
    desc: { ar: 'نرد خلال 24-48 ساعة', en: 'We respond within 24–48 hours' },
  },
  {
    icon: Shield,
    title: { ar: 'الأمان', en: 'Security' },
    detail: 'security@aizzak.com',
    desc: { ar: 'للإبلاغ عن ثغرات أمنية', en: 'For reporting security vulnerabilities' },
  },
  {
    icon: FileText,
    title: { ar: 'الخصوصية', en: 'Privacy' },
    detail: 'privacy@aizzak.com',
    desc: { ar: 'لطلبات البيانات الشخصية', en: 'For personal data requests' },
  },
];

export default function Contact() {
  const { t, lang } = useSettings();

  const [form, setForm] = useState({ name: '', email: '', topic: '', message: '' });
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) return;
    setSending(true);
    setError('');
    try {
      await submitContact(form);
      setSubmitted(true);
    } catch (err) {
      // Prefer the server's message (rate limit with retry hint, field caps —
      // normalized to a string by the http.ts interceptor) over the generic one.
      setError(err?.response?.data?.detail
        || t('فشل الإرسال. يرجى المحاولة مرة أخرى.', 'Failed to send. Please try again.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', padding: '1rem', maxWidth: '780px', margin: '0 auto', width: '100%' }}>

      <AppHeader variant="plain" />

      {/* Title */}
      <div style={{ marginTop: '1.5rem', marginBottom: '0.75rem' }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: '700' }}>{t('تواصل معنا', 'Contact Us')}</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.2rem' }}>
          {t('نحن هنا للمساعدة في أي وقت', 'We are here to help anytime')}
        </p>
      </div>

      <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '2rem 0' }} />

      {/* Contact channels */}
      <h2 style={{ fontSize: '1.05rem', fontWeight: '600', marginBottom: '1rem' }}>
        {t('قنوات التواصل', 'Contact Channels')}
      </h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '1rem', marginBottom: '2.5rem' }}>
        {channels.map(({ icon: Icon, title, detail, desc }, i) => (
          <div key={i} className="glass-panel" style={{ padding: '1.1rem 1.25rem', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <Icon size={18} color="var(--primary-color)" />
              <span style={{ fontWeight: '600', fontSize: '0.9rem' }}>{lang === 'ar' ? title.ar : title.en}</span>
            </div>
            <a href={`mailto:${detail}`} style={{ fontSize: '0.85rem', color: 'var(--primary-color)', textDecoration: 'none' }}>{detail}</a>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{lang === 'ar' ? desc.ar : desc.en}</span>
          </div>
        ))}
      </div>

      {/* Contact form */}
      <h2 style={{ fontSize: '1.05rem', fontWeight: '600', marginBottom: '1rem' }}>
        {t('أرسل رسالة', 'Send a Message')}
      </h2>

      {submitted ? (
        <div className="glass-panel" style={{ padding: '2.5rem', borderRadius: 'var(--radius-lg)', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <MessageSquare size={40} color="var(--primary-color)" />
          <h3 style={{ fontSize: '1.2rem', fontWeight: '600' }}>{t('تم إرسال رسالتك!', 'Message Sent!')}</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            {t('سنتواصل معك على بريدك الإلكتروني خلال 24-48 ساعة.', 'We will get back to you at your email within 24–48 hours.')}
          </p>
          <button onClick={() => setSubmitted(false)} className="btn btn-secondary" style={{ marginTop: '0.5rem' }}>
            {t('إرسال رسالة أخرى', 'Send Another Message')}
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="glass-panel" style={{ padding: '1.75rem', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>

          <div className="contact-form-row">
            <div className="input-group" style={{ margin: 0 }}>
              <label className="input-label">{t('الاسم', 'Name')}</label>
              <input
                type="text" className="input-field"
                placeholder={t('اسمك الكامل', 'Your full name')}
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="input-group" style={{ margin: 0 }}>
              <label className="input-label">{t('البريد الإلكتروني', 'Email')}</label>
              <input
                type="email" className="input-field"
                placeholder={t('بريدك الإلكتروني', 'Your email address')}
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="input-group" style={{ margin: 0 }}>
            <label className="input-label">{t('الموضوع', 'Topic')}</label>
            <select
              className="input-field"
              value={form.topic}
              onChange={e => setForm({ ...form, topic: e.target.value })}
              style={{ appearance: 'none' }}
            >
              <option value="">{t('اختر موضوعاً...', 'Select a topic...')}</option>
              {topics.map(topic => (
                <option key={topic.value} value={topic.value}>
                  {lang === 'ar' ? topic.label.ar : topic.label.en}
                </option>
              ))}
            </select>
          </div>

          <div className="input-group" style={{ margin: 0 }}>
            <label className="input-label">{t('الرسالة', 'Message')}</label>
            <textarea
              className="input-field"
              rows={5}
              placeholder={t('اكتب رسالتك هنا...', 'Write your message here...')}
              value={form.message}
              onChange={e => setForm({ ...form, message: e.target.value })}
              required
              style={{ resize: 'vertical', minHeight: '120px' }}
            />
          </div>

          {error && (
            <div style={{ color: '#ef4444', fontSize: '0.85rem', backgroundColor: 'rgba(239,68,68,0.1)', padding: '0.6rem 1rem', borderRadius: '0.5rem', border: '1px solid rgba(239,68,68,0.3)' }}>
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={sending} style={{ alignSelf: 'flex-start', paddingInline: '2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {sending ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> {t('جاري الإرسال...', 'Sending...')}</> : t('إرسال', 'Send Message')}
          </button>
        </form>
      )}

      {/* Footer */}
      <AppFooter variant="page" />
    </div>
  );
}
