import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Check, Database, FolderOpen, MessagesSquare, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import { useAuth } from '../../../contexts/AuthContext';
import AppFooter from '../../../components/AppFooter';
import AppHeader from '../../../components/AppHeader';
import ConfirmModal from '../../../components/ConfirmModal';
import { createSpace, deleteSpace, listSpaces, renameSpace } from '../api';
import SpaceQuotaBar from '../components/SpaceQuotaBar';

/**
 * The first screen of the RAG agent: the workspace's spaces.
 *
 * A space owns its files AND its conversations, so this page is the only place
 * either can be created outside one. The create/rename/delete flow here is the
 * one `RagHome` used to run over conversations — same shape, same
 * `ConfirmModal`, pointed one level up.
 *
 * "main space" is NOT created here. The server provisions it (backend plan
 * §3.7); this page renders whatever comes back and only shows an empty state
 * when the list is genuinely empty — inventing a space the server does not
 * have would put a card on screen that every subsequent call 404s on.
 */
export default function SpacesHome() {
  const { t } = useSettings();
  const { dbUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [spaces, setSpaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [renameName, setRenameName] = useState('');
  // `SpaceView` sends the reason along when it bounces a space that is not
  // there, so the user lands on an explanation rather than on a list they have
  // to work out for themselves. Read once, from the initial state: it is
  // cleared below so a refresh does not re-announce it.
  const [error, setError] = useState(location.state?.spacesMessage || '');

  useEffect(() => {
    if (!location.state?.spacesMessage) return;
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate]);

  const load = useCallback(async () => {
    try {
      setSpaces(await listSpaces());
    } catch (err) {
      setError(err?.response?.data?.detail || err.message);
    } finally {
      setLoading(false);
    }
  }, []);
  // Deferred a microtask, the pattern the retired `RagHome` used: the effect
  // body itself must not setState synchronously, and `load` resolves into one.
  useEffect(() => { void Promise.resolve().then(load); }, [load]);

  const create = async (event) => {
    event.preventDefault();
    const value = name.trim();
    if (!value || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const space = await createSpace(value);
      navigate(`/rag/s/${space.id}`);
    } catch (err) {
      // A duplicate name (409) leaves the form open with what was typed still
      // in it: the user has one word to change, and closing the field would
      // make them retype the rest to learn that.
      setError(err?.response?.data?.detail || err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Every control inside a card has to stop the click, because the card itself
  // is the navigation target — otherwise "rename" opens the space.
  const startRename = (event, space) => {
    event.stopPropagation();
    setError('');
    setRenaming(space.id);
    setRenameName(space.name);
  };

  const submitRename = async (event) => {
    event.preventDefault();
    event.stopPropagation();
    const id = renaming;
    const value = renameName.trim();
    if (!id || !value) return;
    setError('');
    try {
      const renamed = await renameSpace(id, value);
      setRenaming(null);
      setSpaces((previous) => previous.map((space) => (space.id === id ? renamed : space)));
    } catch (err) {
      setError(err?.response?.data?.detail || err.message);
    }
  };

  const remove = async () => {
    const space = deleting;
    setDeleting(null);
    if (!space) return;
    setError('');
    try {
      await deleteSpace(space.id);
      await load();
    } catch (err) {
      setError(err?.response?.data?.detail || err.message);
    }
  };

  return (
    <div className="rag-shell rag-shell-scroll">
      <AppHeader
        brandTo="/"
        showBackArrow
        subtitle={dbUser?.username ? `${t('مرحباً', 'Welcome')}، ${dbUser.username}` : t('اسأل بياناتك', 'Ask Your Data')}
      />
      {error && (
        <div role="alert" className="rag-error-banner">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')}><X size={16} /></button>
        </div>
      )}
      <main className="rag-landing">
        <section className="glass-panel rag-landing-panel">
          <div className="rag-landing-title">
            <span className="rag-landing-title-icon"><Database size={18} /></span>
            <h2>{t('الوحدات', 'Spaces')}</h2>
            <span className="rag-panel-count rag-landing-count">{spaces.length}</span>
          </div>
          <p className="rag-scope-note">
            {t(
              'كل وحدة تملك ملفّاتها ومحادثاتها. المحادثات داخل الوحدة ترى كل ملفّاتها، ولا ترى ملفّات وحدة أخرى.',
              'Each space owns its own files and conversations. Every conversation in a space sees all of its files, and none from another space.',
            )}
          </p>

          {creating ? (
            <form onSubmit={create} className="rag-create-form">
              <label className="input-label rag-label-sm">{t('اسم الوحدة', 'Space name')}</label>
              <input
                autoFocus
                className="input-field rag-create-input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t('أدخل اسماً للوحدة', 'Enter a space name')}
              />
              <div className="rag-btn-row">
                <button className="btn btn-primary rag-btn-center" disabled={!name.trim() || submitting}>
                  <Check size={15} />{t('إنشاء', 'Create')}
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setCreating(false)}>
                  {t('إلغاء', 'Cancel')}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className="btn btn-primary rag-btn-center"
              onClick={() => { setName(''); setError(''); setCreating(true); }}
            >
              <Plus size={16} /> {t('وحدة جديدة', 'New space')}
            </button>
          )}

          <div className="rag-panel-divider" />

          {/* The empty state is shown only after the first load has actually
              answered — rendering it while the request is in flight would tell
              a user with ten spaces that they have none. */}
          {loading ? (
            <p className="rag-empty-hint">{t('جارٍ التحميل...', 'Loading...')}</p>
          ) : spaces.length === 0 ? (
            <div className="rag-landing-empty">
              <div className="rag-landing-empty-icon"><FolderOpen size={30} /></div>
              <h3>{t('لا توجد وحدات', 'No spaces yet')}</h3>
              <p>{t('أنشئ وحدة، ثم ارفع ملفاتها وابدأ محادثة عنها.', 'Create a space, then upload its files and start a conversation about them.')}</p>
            </div>
          ) : (
            <div className="rag-scroll-list rag-landing-scroll">
              {spaces.map((space) => (
                <article
                  key={space.id}
                  className={`rag-conv-card rag-space-card${renaming === space.id ? ' renaming' : ''}`}
                  onClick={() => renaming !== space.id && navigate(`/rag/s/${space.id}`)}
                >
                  <div className="rag-conv-card-avatar"><FolderOpen size={20} /></div>
                  {renaming === space.id ? (
                    <form onSubmit={submitRename} className="rag-rename-form" onClick={(event) => event.stopPropagation()}>
                      <input
                        autoFocus
                        className="input-field rag-rename-input"
                        value={renameName}
                        onChange={(event) => setRenameName(event.target.value)}
                        aria-label={t('اسم الوحدة', 'Space name')}
                      />
                      <button className="rag-file-summary-btn" disabled={!renameName.trim()} title={t('حفظ', 'Save')}>
                        <Check size={16} />
                      </button>
                      <button type="button" className="rag-file-summary-btn" onClick={() => setRenaming(null)} title={t('إلغاء', 'Cancel')}>
                        <X size={16} />
                      </button>
                    </form>
                  ) : (
                    <div className="rag-conv-card-body">
                      <span className="rag-conv-card-name">{space.name}</span>
                      <div className="rag-conv-card-chips">
                        <span className="rag-chip">
                          <Database size={13} />
                          {t(`${space.file_count} ملف`, `${space.file_count} file(s)`)}
                        </span>
                        <span className="rag-chip">
                          <MessagesSquare size={13} />
                          {t(`${space.conversation_count} محادثة`, `${space.conversation_count} conversation(s)`)}
                        </span>
                      </div>
                      <SpaceQuotaBar bytesUsed={space.bytes_used} />
                    </div>
                  )}
                  <div className="rag-card-actions">
                    <button type="button" className="rag-file-summary-btn" onClick={(event) => startRename(event, space)} title={t('إعادة تسمية الوحدة', 'Rename space')}>
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      className="rag-file-summary-btn"
                      onClick={(event) => { event.stopPropagation(); setDeleting(space); }}
                      title={t('حذف الوحدة', 'Delete space')}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
      <AppFooter variant="row" />

      {/* The counts are the server's, not a guess and not left vague. Deleting
          a space destroys its files, its threads and their whole index with no
          undo — a user who does that without knowing it held twelve files was
          failed by this dialog, not by their own carelessness (§ف-٤). */}
      <ConfirmModal
        open={deleting !== null}
        danger
        title={t('حذف الوحدة', 'Delete space')}
        message={deleting ? t(
          `حذف الوحدة «${deleting.name}» نهائياً؟\nسيُحذف معها ${deleting.file_count} ملفاً و${deleting.conversation_count} محادثة وكل فهرسها. لا يمكن التراجع.`,
          `Permanently delete the space “${deleting.name}”?\nThis also deletes ${deleting.file_count} file(s), ${deleting.conversation_count} conversation(s) and their entire index. This cannot be undone.`,
        ) : ''}
        confirmLabel={t('حذف', 'Delete')}
        cancelLabel={t('إلغاء', 'Cancel')}
        onConfirm={remove}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}
