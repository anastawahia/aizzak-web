import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, KeyRound, Plug, XCircle } from 'lucide-react';
import {
  deletePlatformProviderKey,
  listPlatformProviders,
  probePlatformProvider,
  putPlatformProviderKey,
} from '../api/providers';

const GREEN = '#22c55e';

function messageOf(error) {
  return error?.response?.data?.detail ?? 'Unable to reach the provider surface.';
}

function timestamp(value) {
  return value ? new Date(value).toLocaleString() : '—';
}

// One card per provider, rather than a table: a provider carries a form, a
// key, a route list and a probe result, and none of those fit a column.
function ProviderCard({ t, provider, busy, onStore, onRevoke, onProbe, probe }) {
  const [open, setOpen] = useState(false);
  const [secret, setSecret] = useState('');
  const [label, setLabel] = useState('');
  const [reason, setReason] = useState('');
  const hasKey = provider.key != null;
  const ready = secret.trim().length > 0 && reason.trim().length >= 3;

  function close() {
    // The secret lives in this component and nowhere else, and it is dropped
    // the moment the form closes — it is never put in the panel's state, a
    // URL, or anything that outlives the keystroke that sent it.
    setSecret('');
    setLabel('');
    setReason('');
    setOpen(false);
  }

  async function store() {
    await onStore(provider.provider, secret.trim(), reason.trim(), label.trim());
    close();
  }

  return (
    <div className="glass-panel admin-mon-card">
      <div className="admin-mon-card-head">
        <span className="admin-mon-title" dir="ltr">
          <Plug size={18} /> {provider.provider}
        </span>
        <span className="admin-temp-chip" style={{ color: hasKey || provider.keyless ? GREEN : 'var(--text-secondary)' }}>
          {provider.keyless
            ? t('بلا مفتاح', 'Keyless')
            : hasKey
              ? t('مفتاح منصّة فعّال', 'Platform key active')
              : t('لا مفتاح منصّة', 'No platform key')}
        </span>
      </div>

      <div className="admin-mon-rows">
        {provider.routes.map((route) => (
          <div className="admin-statrow-top" key={`${route.namespace}:${route.capability}`}>
            <span dir="ltr">{route.namespace} · {route.capability}</span>
            <strong dir="ltr">{route.model}</strong>
          </div>
        ))}
      </div>

      {provider.keyless ? (
        <p className="rag-scope-note">
          {t('هذا المزوّد لا يطلب مفتاحًا أصلًا، فمفتاحٌ يُخزَّن له لن يُقرأ. الاختبار هنا يسأل: هل يردّ؟',
            'This provider takes no credential, so a key stored for it would never be read. The probe here asks only whether it answers.')}
        </p>
      ) : hasKey ? (
        <p className="rag-scope-note" dir="auto">
          {t('المفتاح: ', 'Key: ')}<strong dir="ltr">{provider.key.label}</strong>
          {' · '}{t('خُزِّن في ', 'stored ')}{timestamp(provider.key.created_at)}
        </p>
      ) : (
        <p className="rag-scope-note">
          {t('لا تُوفّر المنصّة مفتاحًا لهذا المزوّد. هذا لا يعني تعطيله: مساحةُ عملٍ تحمل مفتاحها الخاص تظلّ تعمل.',
            'The platform supplies no key for this provider. That is not the same as disabled: a workspace holding its own key still works.')}
        </p>
      )}

      {probe && (
        <div className={probe.ok ? 'rag-scope-note' : 'admin-mon-error'} style={probe.ok ? { color: GREEN } : undefined}>
          {probe.ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}{' '}
          {probe.ok
            ? t(`نجح الاتصال خلال ${probe.latency_ms} م.ث`, `Answered in ${probe.latency_ms} ms`)
            : <span dir="ltr">{probe.detail}</span>}
        </div>
      )}

      {open && (
        <div style={{ display: 'grid', gap: '0.5rem' }}>
          <input
            type="password"
            className="admin-user-search"
            autoComplete="off"
            placeholder={t('مفتاح المزوّد', 'Provider key')}
            value={secret}
            onChange={(event) => setSecret(event.target.value)}
            dir="ltr"
          />
          <input
            type="text"
            className="admin-user-search"
            placeholder={t('اسم للمفتاح (اختياري)', 'A name for this key (optional)')}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
          />
          <input
            type="text"
            className="admin-user-search"
            placeholder={t('سبب العملية للتدقيق (3 أحرف على الأقل)', 'Audit reason (at least 3 characters)')}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {/* Testing the typed key BEFORE storing it is the whole reason the
                probe accepts a candidate: rotating a live provider onto a key
                that turns out to be wrong is the failure this avoids. */}
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy || !secret.trim() || !provider.probeable}
              onClick={() => onProbe(provider.provider, secret.trim())}
            >
              {t('اختبر المُدخَل أولًا', 'Test it first')}
            </button>
            <button type="button" className="btn" disabled={busy || !ready} onClick={store}>
              {hasKey ? t('استبدال المفتاح', 'Replace the key') : t('حفظ المفتاح', 'Store the key')}
            </button>
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={close}>
              {t('إلغاء', 'Cancel')}
            </button>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
        {!provider.keyless && !open && (
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => setOpen(true)}>
            {hasKey ? t('استبدال المفتاح', 'Replace the key') : t('إضافة مفتاح', 'Add a key')}
          </button>
        )}
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy || !provider.probeable || (!provider.keyless && !hasKey)}
          title={provider.probeable
            ? undefined
            : t('لا يمكن اختبار مزوّد الصور: الاختبار يعني توليد صورة مدفوعة.',
              'An image provider cannot be probed: testing it would mean generating a billable image.')}
          onClick={() => onProbe(provider.provider)}
        >
          {t('اختبار المفتاح المخزّن', 'Test the stored key')}
        </button>
        {!provider.keyless && hasKey && (
          <button
            type="button"
            className="btn btn-secondary rag-disabled-action"
            disabled={busy}
            onClick={() => onRevoke(provider.provider)}
          >
            {t('سحب المفتاح', 'Withdraw the key')}
          </button>
        )}
      </div>
    </div>
  );
}

// The Service Providers tab: the routing table joined to the platform's own
// keys (BE-ADM-010/011/012).
export default function PlatformProvidersPanel({ t }) {
  const [providers, setProviders] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  // Keyed by provider so one card's result never appears under another's.
  const [probes, setProbes] = useState({});

  // A reload counter rather than a `refresh()` the handlers call directly: the
  // fetch then lives entirely inside the effect, where a `cancelled` guard can
  // drop the answer of a request whose panel has already been unmounted.
  const [reloads, setReloads] = useState(0);
  const reload = useCallback(() => setReloads((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const page = await listPlatformProviders();
        if (cancelled) return;
        setProviders(page.data);
        setError('');
      } catch (failure) {
        if (!cancelled) setError(messageOf(failure));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloads]);

  async function storeKey(provider, secret, reason, label) {
    setBusy(provider);
    setError('');
    try {
      await putPlatformProviderKey(provider, secret, reason, label || undefined);
      reload();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy('');
    }
  }

  async function revokeKey(provider) {
    const reason = window.prompt(
      t('اكتب سبب العملية ليُحفظ في سجل التدقيق (3 أحرف على الأقل):', 'Enter an audit reason (at least 3 characters):'),
    );
    if (reason === null) return;
    // Said in full rather than as "remove": withdrawing the platform key does
    // not stop a workspace that holds its own, and re-enabling means pasting
    // the credential again — revocation cannot be undone.
    if (!window.confirm(t(
      `سحب مفتاح المنصّة لـ${provider}؟ ستتوقّف مساحاتُ العمل التي تعتمد على مفتاح المنصّة، بينما تظلّ من تحمل مفتاحها الخاص تعمل. لا رجعة في السحب: إعادة التفعيل تعني لصق المفتاح من جديد.`,
      `Withdraw the platform key for ${provider}? Workspaces relying on the platform key will stop, while any holding their own keep working. Revocation cannot be undone: re-enabling means pasting the key again.`,
    ))) return;
    setBusy(provider);
    setError('');
    try {
      await deletePlatformProviderKey(provider, reason);
      setProbes((current) => ({ ...current, [provider]: null }));
      reload();
    } catch (failure) {
      setError(messageOf(failure));
    } finally {
      setBusy('');
    }
  }

  async function probe(provider, secret) {
    setBusy(provider);
    setError('');
    try {
      const outcome = await probePlatformProvider(provider, secret);
      setProbes((current) => ({ ...current, [provider]: outcome }));
    } catch (failure) {
      // Only a failure of the PROBE lands here — an unconfigured provider, no
      // stored key, or the per-provider rate limit. A key the vendor rejected
      // resolves normally and is shown inside the card.
      setError(messageOf(failure));
    } finally {
      setBusy('');
    }
  }

  if (error && providers === null) {
    return <div className="admin-mon-error"><AlertTriangle size={18} /> {error}</div>;
  }
  if (providers === null) {
    return <div className="admin-mon-placeholder">{t('جارٍ القراءة…', 'Loading…')}</div>;
  }

  return (
    <div>
      <div className="admin-mon-head">
        <KeyRound size={16} />
        <span>
          {t('المزوّدون المُعدّون على هذا النشر. لا يوجد مفتاح تفعيل/تعطيل: التوجيه إعدادٌ يُقرأ عند الإقلاع، وما يمكن تغييره أثناء التشغيل هو المفتاح — فتخزينُه هو التفعيل وسحبُه هو التعطيل.',
            'The providers configured on this deployment. There is no enable/disable switch: routing is boot-time configuration, and what can change at runtime is the key — storing one is the enable, withdrawing it is the disable.')}
        </span>
      </div>

      {error && <div className="admin-mon-error"><AlertTriangle size={18} /> {error}</div>}

      {providers.length === 0 ? (
        <div className="admin-mon-placeholder">
          {t('لا يوجد مسار توجيه مُعَدّ على هذا النشر، فلا مزوّد يمكن إنفاق مفتاح عليه.',
            'This deployment has no configured route, so there is no provider a key could be spent on.')}
        </div>
      ) : (
        <div className="admin-mon-grid">
          {providers.map((provider) => (
            <ProviderCard
              key={provider.provider}
              t={t}
              provider={provider}
              busy={busy === provider.provider}
              onStore={storeKey}
              onRevoke={revokeKey}
              onProbe={probe}
              probe={probes[provider.provider]}
            />
          ))}
        </div>
      )}
    </div>
  );
}
