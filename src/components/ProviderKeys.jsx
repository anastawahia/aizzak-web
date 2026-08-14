import { useState, useEffect, useCallback } from 'react';
import { KeyRound, CheckCircle2, ShieldCheck, Lock, Trash2, Loader2, AlertTriangle } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';
import { getMyProviders, setProviderKey, deleteProviderKey, testProviderKey } from '../api';

// M11 — user "Service providers" section (Settings). Lists the cloud providers and lets the
// user activate one by entering their own API key. A provider the admin has supplied a global
// key for shows "activated by admin" (the key input is then optional); a provider the admin has
// disabled is locked. Requirements #2/#3/#5/#6 of fix/PLAN_M11_PROVIDER_KEYS_EN.md.
export default function ProviderKeys() {
  const { t } = useSettings();
  const [providers, setProviders] = useState(null);   // MyProvider[] | null
  const [encOk, setEncOk] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState({});             // key -> in-progress input value
  const [busy, setBusy] = useState({});               // key -> 'save' | 'test' | 'remove'
  const [testResult, setTestResult] = useState({});   // key -> {ok, error}

  const load = useCallback(() => {
    getMyProviders()
      .then(({ providers, enc_configured }) => { setProviders(providers); setEncOk(enc_configured); setError(''); })
      .catch(() => setError(t('تعذّر تحميل مزوّدي الخدمة', 'Could not load service providers')));
  }, [t]);

  useEffect(() => { load(); }, [load]);

  const setKey = async (p) => {
    const val = (draft[p.key] || '').trim();
    if (!val) return;
    setBusy((b) => ({ ...b, [p.key]: 'save' }));
    try {
      await setProviderKey(p.key, val);
      setDraft((d) => ({ ...d, [p.key]: '' }));
      setTestResult((r) => ({ ...r, [p.key]: undefined }));
      load();
    } catch (e) {
      setError(e?.response?.data?.detail || t('تعذّر حفظ المفتاح', 'Could not save the key'));
    } finally {
      setBusy((b) => ({ ...b, [p.key]: undefined }));
    }
  };

  const removeKey = async (p) => {
    setBusy((b) => ({ ...b, [p.key]: 'remove' }));
    try { await deleteProviderKey(p.key); load(); }
    catch { setError(t('تعذّر حذف المفتاح', 'Could not remove the key')); }
    finally { setBusy((b) => ({ ...b, [p.key]: undefined })); }
  };

  const testKey = async (p) => {
    const val = (draft[p.key] || '').trim();
    if (!val) return;
    setBusy((b) => ({ ...b, [p.key]: 'test' }));
    try {
      const res = await testProviderKey(p.key, val);
      setTestResult((r) => ({ ...r, [p.key]: res }));
    } catch {
      setTestResult((r) => ({ ...r, [p.key]: { ok: false, error: t('فشل الاختبار', 'Test failed') } }));
    } finally {
      setBusy((b) => ({ ...b, [p.key]: undefined }));
    }
  };

  if (error && !providers) return <div style={{ fontSize: '0.8rem', color: 'var(--danger-color)' }}>{error}</div>;
  if (!providers) return <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{t('جارٍ التحميل…', 'Loading…')}</div>;

  const input = { flex: 1, minWidth: 0, padding: '0.4rem 0.55rem', background: 'var(--input-bg)', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', color: 'var(--text-primary)', fontFamily: 'inherit', fontSize: '0.8rem' };
  const smBtn = { padding: '0.4rem 0.6rem', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
      <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
        {t('فعّل نموذجًا سحابيًا بإدخال مفتاح API الخاص بك. النماذج المحلية لا تحتاج مفتاحًا.',
           'Activate a cloud model by entering your own API key. Local models need no key.')}
      </p>

      {!encOk && (
        <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center', fontSize: '0.76rem', color: 'var(--danger-color)' }}>
          <AlertTriangle size={14} />
          {t('تخزين المفاتيح غير مُهيّأ على الخادم (PROVIDER_KEY_ENC_KEY).',
             'Key storage is not configured on the server (PROVIDER_KEY_ENC_KEY).')}
        </div>
      )}
      {error && <div style={{ fontSize: '0.76rem', color: 'var(--danger-color)' }}>{error}</div>}

      {providers.map((p) => {
        const locked = !p.admin_enabled;
        const tr = testResult[p.key];
        return (
          <div key={p.key} style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)', padding: '0.6rem', opacity: locked ? 0.6 : 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.45rem' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', fontWeight: 500 }}>
                <KeyRound size={14} color="var(--primary-color)" /> {p.label}
              </span>
              {locked ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  <Lock size={12} /> {t('معطّل من الإدارة', 'Disabled by admin')}
                </span>
              ) : p.active ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.72rem', color: 'var(--success-color, #22c55e)' }}>
                  {p.source === 'admin' ? <ShieldCheck size={13} /> : <CheckCircle2 size={13} />}
                  {p.source === 'admin' ? t('مفعّل من الإدارة', 'Activated by admin') : t('مفعّل', 'Activated')}
                  {p.has_user_key && p.key_last4 ? ` ····${p.key_last4}` : ''}
                </span>
              ) : (
                <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>{t('غير مفعّل', 'Not activated')}</span>
              )}
            </div>

            {!locked && (
              <>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <input
                    type="password" autoComplete="off" style={input}
                    placeholder={p.source === 'admin'
                      ? t('اختياري — استخدم مفتاحك الخاص', 'Optional — use your own key')
                      : t('أدخل مفتاح API', 'Enter API key')}
                    value={draft[p.key] || ''}
                    onChange={(e) => setDraft((d) => ({ ...d, [p.key]: e.target.value }))}
                  />
                  <button className="btn btn-secondary" style={smBtn} disabled={!!busy[p.key] || !(draft[p.key] || '').trim()} onClick={() => testKey(p)}>
                    {busy[p.key] === 'test' ? <Loader2 size={13} className="spin" /> : null} {t('اختبار', 'Test')}
                  </button>
                  <button className="btn btn-primary" style={smBtn} disabled={!!busy[p.key] || !(draft[p.key] || '').trim()} onClick={() => setKey(p)}>
                    {busy[p.key] === 'save' ? <Loader2 size={13} className="spin" /> : null} {t('حفظ', 'Save')}
                  </button>
                  {p.has_user_key && (
                    <button className="btn btn-secondary" style={{ ...smBtn, color: 'var(--danger-color)' }} disabled={!!busy[p.key]} onClick={() => removeKey(p)} title={t('حذف مفتاحي', 'Remove my key')}>
                      {busy[p.key] === 'remove' ? <Loader2 size={13} className="spin" /> : <Trash2 size={13} />}
                    </button>
                  )}
                </div>
                {tr && (
                  <div style={{ marginTop: '0.4rem', fontSize: '0.74rem', color: tr.ok ? 'var(--success-color, #22c55e)' : 'var(--danger-color)' }}>
                    {tr.ok ? t('المفتاح يعمل ✓', 'Key works ✓') : `${t('فشل', 'Failed')}: ${tr.error || ''}`}
                  </div>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
