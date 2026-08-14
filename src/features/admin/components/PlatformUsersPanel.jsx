import { useCallback, useEffect, useState } from 'react';
import {
  deletePlatformUser,
  listPlatformUsers,
  setPlatformAdminRole,
  setPlatformUserStatus,
  setPlatformWorkspaceRole,
} from '../api/users';

function messageOf(error) {
  return error?.response?.data?.detail ?? 'Unable to load platform users.';
}

function timestamp(value) {
  return value ? new Date(value).toLocaleString() : '—';
}

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export default function PlatformUsersPanel({ t }) {
  const [state, setState] = useState({ status: 'loading', page: null, error: '', changing: '' });
  const [offset, setOffset] = useState(0);
  const [term, setTerm] = useState('');
  // The typed value and the one the request uses are separate: keystrokes must
  // not each cost a cross-tenant query.
  const [query, setQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setQuery(term.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [term]);

  const refresh = useCallback(() => {
    setState((current) => ({ ...current, status: 'loading', error: '' }));
    return listPlatformUsers({ limit: PAGE_SIZE, offset, q: query })
      .then((page) => setState({ status: 'ready', page, error: '', changing: '' }))
      .catch((error) => setState({ status: 'error', page: null, error: messageOf(error), changing: '' }));
  }, [offset, query]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  function search(value) {
    setTerm(value);
    // A new query renumbers the result set, so page 3 of the old one is not a
    // place to land: an offset past the new total would show an empty table.
    setOffset(0);
  }

  async function changeStatus(user) {
    const nextStatus = user.status === 'active' ? 'disabled' : 'active';
    const action = nextStatus === 'disabled' ? t('تعطيل', 'Disable') : t('تفعيل', 'Enable');
    const reason = window.prompt(
      t('اكتب سبب العملية ليُحفظ في سجل التدقيق (3 أحرف على الأقل):', 'Enter an audit reason (at least 3 characters):'),
    );
    if (reason === null) return;
    if (!window.confirm(t(
      `${action} حساب ${user.email}؟ سيُطبّق الأثر فورًا على جلساته الحالية والجديدة.`,
      `${action} ${user.email}? This takes effect immediately for current and new sessions.`,
    ))) return;
    setState((current) => ({ ...current, changing: user.id, error: '' }));
    try {
      await setPlatformUserStatus(user.id, nextStatus, reason);
      await refresh();
    } catch (error) {
      setState((current) => ({ ...current, changing: '', error: messageOf(error) }));
    }
  }

  async function changeRole(user, scope) {
    const platformRole = scope === 'platform';
    const role = platformRole ? 'platform_admin' : 'admin';
    const enabled = !user.roles.includes(role);
    const action = enabled ? t('منح', 'Grant') : t('سحب', 'Revoke');
    const label = platformRole ? 'platform_admin' : t('مدير مساحة العمل', 'workspace admin');
    const reason = window.prompt(
      t('اكتب سبب العملية ليُحفظ في سجل التدقيق (3 أحرف على الأقل):', 'Enter an audit reason (at least 3 characters):'),
    );
    if (reason === null) return;
    if (!window.confirm(t(
      `${action} دور ${label} للمستخدم ${user.email}؟`,
      `${action} the ${label} role for ${user.email}?`,
    ))) return;
    const changing = `${user.id}:${scope}`;
    setState((current) => ({ ...current, changing, error: '' }));
    try {
      if (platformRole) await setPlatformAdminRole(user.id, enabled, reason);
      else await setPlatformWorkspaceRole(user.id, 'admin', enabled, reason);
      await refresh();
    } catch (error) {
      setState((current) => ({ ...current, changing: '', error: messageOf(error) }));
    }
  }

  async function removeUser(user) {
    const reason = window.prompt(
      t('اكتب سبب العملية ليُحفظ في سجل التدقيق (3 أحرف على الأقل):', 'Enter an audit reason (at least 3 characters):'),
    );
    if (reason === null) return;
    // Spelled out rather than summarized as "delete": what the server erases
    // here cannot be brought back by re-enabling the account, and what it
    // leaves behind must not be mistaken for having been erased too.
    if (!window.confirm(t(
      `حذف حساب ${user.email} نهائيًا؟ يُمحى بريده واسمه، وتُسحب كل أدواره، وتُقطع جلساته فورًا — ولا تراجع عن ذلك. استخدم «تعطيل» إن كنت تريد إجراءً قابلًا للعكس. محتوى مساحة عمله (محادثاته وملفاته) لا يُحذف بهذه العملية.`,
      `Permanently delete ${user.email}? Their email and name are erased, every role is revoked and their sessions are cut off at once — none of it can be undone. Use Disable if you want something reversible. Their workspace content (conversations and files) is not deleted by this.`,
    ))) return;
    const changing = `${user.id}:delete`;
    setState((current) => ({ ...current, changing, error: '' }));
    try {
      await deletePlatformUser(user.id, reason);
      await refresh();
    } catch (error) {
      setState((current) => ({ ...current, changing: '', error: messageOf(error) }));
    }
  }

  const { page } = state;
  const filtered = query !== '';
  const shown = page ? page.data.length : 0;
  const first = shown ? offset + 1 : 0;
  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      <div className="admin-user-toolbar">
        <input
          type="search"
          className="admin-user-search"
          value={term}
          onChange={(event) => search(event.target.value)}
          placeholder={t('ابحث بالبريد أو الاسم…', 'Search by email or name…')}
          aria-label={t('البحث في مستخدمي المنصة', 'Search platform users')}
        />
        {filtered ? (
          <button type="button" className="btn btn-secondary" onClick={() => search('')}>
            {t('مسح البحث', 'Clear search')}
          </button>
        ) : null}
      </div>
      {/* Under a search the server counts the matching users, not the platform —
          the label has to say so rather than let a filtered total read global. */}
      <div className="admin-user-stats">
        <span>{filtered ? t('نتائج مطابقة', 'Matching') : t('الإجمالي', 'Total')}: <strong>{page ? page.stats.total : '—'}</strong></span>
        <span>{t('نشط', 'Active')}: <strong>{page ? page.stats.active : '—'}</strong></span>
        <span>{t('معطل', 'Disabled')}: <strong>{page ? page.stats.disabled : '—'}</strong></span>
        <span>{t('متصل الآن', 'Online now')}: <strong>{page ? page.stats.online : '—'}</strong></span>
      </div>
      {state.status === 'error' ? <p className="rag-error">{state.error}</p> : null}
      {state.status === 'loading' && !page ? (
        <p className="rag-scope-note">{t('جارٍ تحميل مستخدمي المنصة…', 'Loading platform users…')}</p>
      ) : null}
      {page && shown === 0 ? (
        <div className="admin-user-pager">
          <span className="rag-scope-note">
            {filtered
              ? t('لا مستخدم يطابق هذا البحث.', 'No user matches this search.')
              : t('لا مستخدمين بعد.', 'No users yet.')}
          </span>
          {/* Without this the pager is gone with the table, and an offset that
              outran a shrunken set would have no way back. */}
          {offset > 0 ? (
            <button type="button" className="btn btn-secondary" onClick={() => setOffset(0)}>
              {t('العودة إلى البداية', 'Back to the first page')}
            </button>
          ) : null}
        </div>
      ) : null}
      {page && shown > 0 ? <>
      <div className="admin-user-table-wrap">
        <table className="admin-user-table">
          <thead><tr><th>{t('المستخدم', 'User')}</th><th>{t('الحالة', 'Status')}</th><th>{t('آخر ظهور', 'Last seen')}</th><th>{t('الأدوار', 'Roles')}</th><th>{t('مساحة العمل', 'Workspace')}</th><th>{t('تاريخ الإنشاء', 'Created')}</th><th>{t('إجراء', 'Action')}</th></tr></thead>
          <tbody>{page.data.map((user) => {
            const changingThisUser = state.changing === user.id || state.changing.startsWith(`${user.id}:`);
            return <tr key={user.id}>
            <td><strong>{user.display_name || user.email}</strong><small>{user.email}</small></td>
            <td><span className={`admin-presence${user.online ? ' online' : ''}`}>{user.online ? t('متصل', 'Online') : user.status}</span></td>
            <td>{timestamp(user.last_seen_at)}</td>
            <td>{user.roles.join(', ') || '—'}</td>
            <td><code>{user.workspace_id}</code></td>
            <td>{timestamp(user.created_at)}</td>
            <td><div style={{ display: 'grid', gap: '.35rem' }}>
              <button type="button" className={`btn ${user.status === 'active' ? 'danger-soft' : 'btn-secondary'}`} disabled={changingThisUser} onClick={() => changeStatus(user)}>{state.changing === user.id ? t('جارٍ الحفظ…', 'Saving…') : user.status === 'active' ? t('تعطيل', 'Disable') : t('تفعيل', 'Enable')}</button>
              <button type="button" className="btn btn-secondary" disabled={changingThisUser} onClick={() => changeRole(user, 'workspace')}>{state.changing === `${user.id}:workspace` ? t('جارٍ الحفظ…', 'Saving…') : user.roles.includes('admin') ? t('سحب مدير مساحة العمل', 'Revoke workspace admin') : t('منح مدير مساحة العمل', 'Grant workspace admin')}</button>
              <button type="button" className="btn btn-secondary" disabled={changingThisUser} onClick={() => changeRole(user, 'platform')}>{state.changing === `${user.id}:platform` ? t('جارٍ الحفظ…', 'Saving…') : user.roles.includes('platform_admin') ? t('سحب مدير المنصة', 'Revoke platform admin') : t('منح مدير المنصة', 'Grant platform admin')}</button>
              {/* Last, and styled apart from the reversible pair above it. */}
              <button type="button" className="btn admin-user-delete" disabled={changingThisUser} onClick={() => removeUser(user)}>{state.changing === `${user.id}:delete` ? t('جارٍ الحذف…', 'Deleting…') : t('حذف نهائي', 'Delete permanently')}</button>
            </div></td>
          </tr>;
          })}</tbody>
        </table>
      </div>
      <div className="admin-user-pager">
        <span className="rag-scope-note">
          {t(
            `${first}–${offset + shown} من ${page.stats.total}`,
            `${first}–${offset + shown} of ${page.stats.total}`,
          )}
        </span>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={offset === 0 || state.status === 'loading'}
          onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
        >
          {t('السابق', 'Previous')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={page.next_offset === null || state.status === 'loading'}
          onClick={() => setOffset(page.next_offset)}
        >
          {t('التالي', 'Next')}
        </button>
      </div>
      </> : null}
    </div>
  );
}
