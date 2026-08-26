import { useCallback, useEffect, useState } from 'react';
import {
  Crown,
  MoreVertical,
  Search,
  Shield,
  ShieldOff,
  Trash2,
  UserCheck,
  Users,
  UserX,
  Wifi,
} from 'lucide-react';
import Dropdown from '../../../components/Dropdown';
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

function timestamp(value, lang) {
  return value ? new Date(value).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US') : '—';
}

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

export default function PlatformUsersPanel({ t, lang }) {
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
  const statCards = [
    { label: filtered ? t('نتائج مطابقة', 'Matching users') : t('إجمالي المستخدمين', 'Total users'), value: page?.stats.total ?? '—', icon: Users },
    { label: t('المستخدمون النشطون', 'Active users'), value: page?.stats.active ?? '—', icon: UserCheck },
    { label: t('متصل الآن', 'Online now'), value: page?.stats.online ?? '—', icon: Wifi },
    { label: t('الحسابات المعطلة', 'Disabled accounts'), value: page?.stats.disabled ?? '—', icon: UserX },
  ];

  return (
    <div className="admin-users">
      <div className="admin-stat-grid">
        {statCards.map(({ label, value, icon: Icon }) => (
          <div key={label} className="glass-panel admin-stat-card">
            <span className="admin-stat-icon"><Icon size={20} /></span>
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </div>
      {state.status === 'error' ? <p className="rag-error">{state.error}</p> : null}

      <section className="glass-panel admin-users-panel">
        <div className="admin-users-panel-head">
          <h2><Users size={18} /> {t('المستخدمون', 'Users')}</h2>
          <div className="admin-user-toolbar">
            <label className="admin-user-search">
              <Search size={16} />
              <input
                type="search"
                value={term}
                onChange={(event) => search(event.target.value)}
                placeholder={t('ابحث بالبريد أو الاسم…', 'Search by email or name…')}
                aria-label={t('البحث في مستخدمي المنصة', 'Search platform users')}
              />
            </label>
            {filtered ? (
              <button type="button" className="btn btn-secondary" onClick={() => search('')}>
                {t('مسح', 'Clear')}
              </button>
            ) : null}
          </div>
        </div>

        {state.status === 'loading' && !page ? (
          <div className="admin-table-state">{t('جارٍ تحميل مستخدمي المنصة…', 'Loading platform users…')}</div>
        ) : null}
        {page && shown === 0 ? (
          <div className="admin-table-state">
            <span>{filtered ? t('لا مستخدم يطابق هذا البحث.', 'No user matches this search.') : t('لا مستخدمين بعد.', 'No users yet.')}</span>
            {offset > 0 ? <button type="button" className="btn btn-secondary" onClick={() => setOffset(0)}>{t('العودة إلى البداية', 'Back to the first page')}</button> : null}
          </div>
        ) : null}
        {page && shown > 0 ? <>
          <div className="admin-user-table-wrap">
            <table className="admin-user-table">
              <thead><tr><th>{t('المستخدم', 'User')}</th><th>{t('الحالة', 'Status')}</th><th>{t('آخر ظهور', 'Last seen')}</th><th>{t('الأدوار', 'Roles')}</th><th>{t('تاريخ الإنشاء', 'Created')}</th><th>{t('الإجراءات', 'Actions')}</th></tr></thead>
              <tbody>{page.data.map((user) => {
                const changingThisUser = state.changing === user.id || state.changing.startsWith(`${user.id}:`);
                const platformAdmin = user.roles.includes('platform_admin');
                const workspaceAdmin = user.roles.includes('admin');
                return <tr key={user.id} className={user.status === 'disabled' ? 'is-disabled' : ''}>
                  <td><strong>{user.display_name || user.email}</strong><small dir="ltr">{user.email}</small></td>
                  <td><span className={`admin-presence${user.online ? ' online' : user.status === 'disabled' ? ' disabled' : ''}`}>{user.online ? t('متصل', 'Online') : user.status === 'disabled' ? t('معطل', 'Disabled') : t('نشط', 'Active')}</span></td>
                  <td className="admin-nowrap">{timestamp(user.last_seen_at, lang)}</td>
                  <td><div className="admin-role-list">
                    {platformAdmin && <span className="admin-role platform"><Crown size={11} /> {t('مدير المنصة', 'Platform admin')}</span>}
                    {workspaceAdmin && <span className="admin-role"><Shield size={11} /> {t('مدير مساحة', 'Workspace admin')}</span>}
                    {!platformAdmin && !workspaceAdmin && <span className="admin-muted">{t('مستخدم', 'User')}</span>}
                  </div></td>
                  <td className="admin-nowrap">{timestamp(user.created_at, lang)}</td>
                  <td>
                    <Dropdown
                      align="end"
                      trigger={({ open, toggle, ref, onKeyDown }) => (
                        <button ref={ref} type="button" className="btn btn-secondary admin-actions-trigger" disabled={changingThisUser} onClick={toggle} onKeyDown={onKeyDown} aria-haspopup="menu" aria-expanded={open} aria-label={t('إجراءات المستخدم', 'User actions')}>
                          <MoreVertical size={16} />
                        </button>
                      )}
                      items={[
                        { label: user.status === 'active' ? t('تعطيل الحساب', 'Disable account') : t('تفعيل الحساب', 'Enable account'), icon: user.status === 'active' ? <UserX size={15} /> : <UserCheck size={15} />, onSelect: () => changeStatus(user) },
                        { label: workspaceAdmin ? t('سحب مدير مساحة العمل', 'Revoke workspace admin') : t('منح مدير مساحة العمل', 'Grant workspace admin'), icon: workspaceAdmin ? <ShieldOff size={15} /> : <Shield size={15} />, onSelect: () => changeRole(user, 'workspace') },
                        { label: platformAdmin ? t('سحب مدير المنصة', 'Revoke platform admin') : t('منح مدير المنصة', 'Grant platform admin'), icon: platformAdmin ? <ShieldOff size={15} /> : <Crown size={15} />, onSelect: () => changeRole(user, 'platform') },
                        { separator: true },
                        { label: t('حذف نهائي', 'Delete permanently'), icon: <Trash2 size={15} />, danger: true, onSelect: () => removeUser(user) },
                      ]}
                    />
                  </td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <div className="admin-user-pager">
            <span className="rag-scope-note">{t(`${first}–${offset + shown} من ${page.stats.total}`, `${first}–${offset + shown} of ${page.stats.total}`)}</span>
            <button type="button" className="btn btn-secondary" disabled={offset === 0 || state.status === 'loading'} onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}>{t('السابق', 'Previous')}</button>
            <button type="button" className="btn btn-secondary" disabled={page.next_offset === null || state.status === 'loading'} onClick={() => setOffset(page.next_offset)}>{t('التالي', 'Next')}</button>
          </div>
        </> : null}
      </section>
    </div>
  );
}
