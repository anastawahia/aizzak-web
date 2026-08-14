import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useSettings } from '../contexts/SettingsContext';
import { useNavigate } from 'react-router-dom';
import { Plus, MessageSquare, Loader2, Trash2, Search, MoreVertical, Pencil, Check, X, Database, FileEdit, Settings2 } from 'lucide-react';
import { listAgents, createAgent, deleteAgent, renameAgent } from '../api';
import AppHeader from '../components/AppHeader';
import AppFooter from '../components/AppFooter';
import Dropdown from '../components/Dropdown';
import Select from '../components/Select';
import ConfirmModal from '../components/ConfirmModal';
import { modelAccent } from '../config/models';
import { useRagModels } from '../hooks/useRagModels';
import { firstName } from '../utils/name';

// Convert a #rrggbb hex to an rgba() string with the given alpha.
const hexToRgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
};

export default function Dashboard() {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [newAgentName, setNewAgentName] = useState('');
  const { dbUser } = useAuth();
  const { t, lang, defaultModel } = useSettings();
  const [newAgentModel, setNewAgentModel] = useState(defaultModel);
  const [searchQuery, setSearchQuery] = useState('');
  const [renamingId, setRenamingId] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const navigate = useNavigate();
  const { modelOptions } = useRagModels();

  useEffect(() => {
    if (dbUser && !dbUser.is_disabled) fetchAgents();
    else if (!dbUser) setLoading(false);
  }, [dbUser]);

  const fetchAgents = async () => {
    try {
      const data = await listAgents(dbUser.id);
      setAgents(data);
    } catch (error) {
      console.error("Failed to fetch agents:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateAgent = async (e) => {
    e.preventDefault();
    if (!newAgentName.trim()) return;
    try {
      const data = await createAgent(newAgentName, newAgentModel);
      setAgents([data, ...agents]);
      setIsCreating(false);
      setNewAgentName('');
      navigate(`/chat/${data.id}`);
    } catch (error) {
      console.error("Failed to create agent:", error);
    }
  };

  const handleDeleteAgent = async () => {
    if (!pendingDelete) return;
    const { id } = pendingDelete;
    try {
      await deleteAgent(id);
      setAgents(prev => prev.filter(a => a.id !== id));
    } catch (error) {
      console.error("Failed to delete agent:", error);
    } finally {
      setPendingDelete(null);
    }
  };

  const handleRenameAgent = async (e, agentId) => {
    e.preventDefault();
    e.stopPropagation();
    if (!renameValue.trim()) return;
    try {
      await renameAgent(agentId, renameValue.trim());
      setAgents(prev => prev.map(a => a.id === agentId ? { ...a, name: renameValue.trim() } : a));
      setRenamingId(null);
    } catch (error) {
      console.error("Failed to rename agent:", error);
    }
  };

  return (
    <div style={{ padding: '0.5rem 1.5rem 2rem', maxWidth: '1440px', margin: '0 auto', width: '100%' }}>

      {/* Unified top bar */}
      <div style={{ marginBottom: '2.5rem' }}>
        <AppHeader
          brandTo="/"
          showBackArrow
          subtitle={dbUser?.username
            ? `${t('مرحباً', 'Welcome')}، ${firstName(dbUser.username)} 👋`
            : t('لوحة التحكم الخاصة بك', 'Your Dashboard')}
        />
      </div>

      {/* Create Agent Form */}
      {isCreating ? (
        <div className="glass-panel animate-fade-in" style={{ padding: '2rem', marginBottom: '2rem', borderRadius: 'var(--radius-lg)' }}>
          <h2 style={{ marginBottom: '1.5rem', fontSize: '1.25rem' }}>{t('إنشاء وكيل جديد', 'Create New Agent')}</h2>
          <form onSubmit={handleCreateAgent} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '500px' }}>
            <div className="input-group">
              <label className="input-label">{t('اسم الوكيل (مثال: معلم الرياضيات)', 'Agent name (e.g. Math Teacher)')}</label>
              <input
                type="text" className="input-field"
                value={newAgentName} onChange={(e) => setNewAgentName(e.target.value)}
                placeholder={t('أدخل اسماً للوكيل', 'Enter agent name')}
                autoFocus required
              />
            </div>
            <div className="input-group">
              <label className="input-label">{t('النموذج الذكي', 'AI Model')}</label>
              <Select
                value={newAgentModel}
                onChange={setNewAgentModel}
                placeholder={t('اختر نموذجاً', 'Choose a model')}
                options={modelOptions}
              />
            </div>
            <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>{t('إنشاء والبدء', 'Create & Start')}</button>
              <button type="button" onClick={() => setIsCreating(false)} className="btn btn-secondary" style={{ flex: 1 }}>{t('إلغاء', 'Cancel')}</button>
            </div>
          </form>
        </div>
      ) : (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', gap: '1rem', flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: '1.5rem', flexShrink: 0 }}>{t('وكلاؤك السابقون', 'Your Agents')}</h2>
          <div style={{ position: 'relative', flex: 1, minWidth: '180px', maxWidth: '320px' }}>
            <Search size={16} style={{ position: 'absolute', top: '50%', transform: 'translateY(-50%)', right: lang === 'ar' ? 'auto' : '0.75rem', left: lang === 'ar' ? '0.75rem' : 'auto', color: 'var(--text-secondary)', pointerEvents: 'none' }} />
            <input
              type="text"
              className="input-field"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={t('ابحث عن وكيل...', 'Search agents...')}
              style={{ paddingRight: lang === 'ar' ? '0.75rem' : '2.25rem', paddingLeft: lang === 'ar' ? '2.25rem' : '0.75rem', paddingTop: '0.5rem', paddingBottom: '0.5rem', fontSize: '0.9rem' }}
            />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
            <button
              onClick={() => navigate('/rag')}
              className="btn btn-secondary"
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}
            >
              <Database size={18} /> {t('اسأل بياناتك', 'Ask Your Data')}
            </button>
            <Dropdown
              align="end"
              trigger={({ toggle, ref, onKeyDown, open }) => (
                <button
                  ref={ref}
                  onClick={toggle}
                  onKeyDown={onKeyDown}
                  aria-haspopup="menu"
                  aria-expanded={open}
                  className="btn btn-primary"
                  style={{ flexShrink: 0 }}
                >
                  <Plus size={20} /> {t('وكيل جديد', 'New Agent')}
                </button>
              )}
              items={[
                {
                  label: t('وكيل تعديل الملفات', 'File Editing Agent'),
                  icon: <FileEdit size={16} />,
                  onSelect: () => navigate('/agent/files'),
                },
                { separator: true },
                {
                  label: t('خصص وكيلك', 'Customize Your Agent'),
                  icon: <Settings2 size={16} />,
                  onSelect: () => setIsCreating(true),
                },
              ]}
            />
          </div>
        </div>
      )}

      {/* Agents Grid */}
      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '4rem' }}>
          <Loader2 size={32} color="var(--primary-color)" style={{ animation: 'spin 1s linear infinite' }} />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
          {(() => {
            const filtered = agents.filter(a => a.name.toLowerCase().includes(searchQuery.toLowerCase()));
            if (filtered.length === 0 && !isCreating) return (
              <div className="glass-panel" style={{ gridColumn: '1 / -1', padding: '4rem 2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
                {searchQuery
                  ? t(`لا توجد نتائج لـ "${searchQuery}"`, `No results for "${searchQuery}"`)
                  : t('لا يوجد وكلاء حالياً. قم بإنشاء أول وكيل ذكي لك!', 'No agents yet. Create your first AI agent!')}
              </div>
            );
            return filtered.map(agent => {
              const accent = modelAccent(agent.model_name);
              return (
              <div
                key={agent.id}
                className="glass-panel"
                style={{ padding: '1.5rem', cursor: 'pointer', transition: 'transform 0.2s, box-shadow 0.2s, border-color 0.2s', display: 'flex', flexDirection: 'column', gap: '1rem', position: 'relative' }}
                onClick={() => navigate(`/chat/${agent.id}`)}
                onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-4px)'; e.currentTarget.style.boxShadow = `0 0 24px ${hexToRgba(accent, 0.45)}`; e.currentTarget.style.borderColor = hexToRgba(accent, 0.6); }}
                onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = 'var(--shadow-lg)'; e.currentTarget.style.borderColor = 'var(--border-color)'; }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ backgroundColor: hexToRgba(accent, 0.12), padding: '0.75rem', borderRadius: '50%' }}>
                    <MessageSquare size={24} color={accent} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {renamingId === agent.id ? (
                      <form onSubmit={e => handleRenameAgent(e, agent.id)} onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                        <input
                          autoFocus
                          className="input-field"
                          value={renameValue}
                          onChange={e => setRenameValue(e.target.value)}
                          style={{ padding: '0.3rem 0.6rem', fontSize: '1rem', flex: 1 }}
                        />
                        <button type="submit" style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--primary-color)', display: 'flex' }}><Check size={16} /></button>
                        <button type="button" onClick={e => { e.stopPropagation(); setRenamingId(null); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', display: 'flex' }}><X size={16} /></button>
                      </form>
                    ) : (
                      <>
                        <h3 style={{ fontSize: '1.1rem', marginBottom: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{agent.name}</h3>
                        <span style={{ fontSize: '0.8rem', color: accent, backgroundColor: hexToRgba(accent, 0.15), padding: '0.2rem 0.6rem', borderRadius: '1rem' }}>
                          {agent.model_name}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Three-dots menu */}
                  <div onClick={e => e.stopPropagation()}>
                    <Dropdown
                      align="end"
                      trigger={({ toggle, ref, onKeyDown, open }) => (
                        <button
                          ref={ref}
                          onClick={toggle}
                          onKeyDown={onKeyDown}
                          aria-haspopup="menu"
                          aria-expanded={open}
                          aria-label={t('خيارات الوكيل', 'Agent options')}
                          style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '0.3rem', borderRadius: '0.4rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center' }}
                        >
                          <MoreVertical size={18} />
                        </button>
                      )}
                      items={[
                        {
                          label: t('إعادة تسمية', 'Rename'),
                          icon: <Pencil size={15} />,
                          onSelect: () => { setRenamingId(agent.id); setRenameValue(agent.name); },
                        },
                        { separator: true },
                        {
                          label: t('حذف', 'Delete'),
                          icon: <Trash2 size={15} />,
                          danger: true,
                          onSelect: () => setPendingDelete({ id: agent.id, name: agent.name }),
                        },
                      ]}
                    />
                  </div>
                </div>

                <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--border-color)' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    {new Date(agent.created_at).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </span>
                </div>
              </div>
            );
            });
          })()}
        </div>
      )}

      {/* Footer */}
      <AppFooter variant="page" />

      {/* Delete confirmation */}
      <ConfirmModal
        open={!!pendingDelete}
        danger
        title={t('حذف الوكيل', 'Delete Agent')}
        message={pendingDelete && t(
          `هل أنت متأكد من حذف الوكيل "${pendingDelete.name}"؟\nسيتم حذف جميع المحادثات نهائياً ولا يمكن التراجع.`,
          `Are you sure you want to delete "${pendingDelete.name}"?\nAll conversations will be permanently deleted and cannot be undone.`
        )}
        confirmLabel={t('حذف', 'Delete')}
        onConfirm={handleDeleteAgent}
        onCancel={() => setPendingDelete(null)}
      />

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      `}</style>
    </div>
  );
}
