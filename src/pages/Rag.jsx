import { useNavigate, useParams } from 'react-router-dom';
import { useSettings } from '../contexts/SettingsContext';
import { ArrowRight, ArrowLeft, Construction } from 'lucide-react';
import SpacesHome from '../features/rag/pages/SpacesHome';
import SpaceView from '../features/rag/pages/SpaceView';

const AGENT_META = {
  files: {
    titleAr: 'وكيل تعديل الملفات',
    titleEn: 'File Editing Agent',
    descAr: 'هذا الوكيل قيد التطوير وسيكون متاحاً قريباً.',
    descEn: 'This agent is under development and will be available soon.',
  },
};

/**
 * The RAG agent's three levels, dispatched by which parameters the matched
 * route supplied:
 *
 *   /rag                       → the spaces index
 *   /rag/s/:spaceId            → a space (redirects itself onto a thread)
 *   /rag/s/:spaceId/:convId    → the three-column screen
 *
 * `/agent/:type` still lands here too, for the agents that are not built yet.
 */
export default function Rag() {
  const { type, spaceId } = useParams();
  const { t, lang } = useSettings();
  const navigate = useNavigate();

  if (type === undefined) return spaceId === undefined ? <SpacesHome /> : <SpaceView />;
  if (type === 'data') return <SpacesHome />;

  const meta = AGENT_META[type] || AGENT_META.files;

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem', gap: '2rem' }}>
      <div className="glass-panel" style={{ padding: '3rem 2.5rem', maxWidth: '480px', width: '100%', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem' }}>
        <div style={{ backgroundColor: 'rgba(var(--primary-rgb, 99,102,241), 0.12)', padding: '1.25rem', borderRadius: '50%' }}>
          <Construction size={36} color="var(--primary-color)" />
        </div>
        <div>
          <h2 style={{ fontSize: '1.4rem', marginBottom: '0.75rem' }}>
            {t(meta.titleAr, meta.titleEn)}
          </h2>
          <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            {t(meta.descAr, meta.descEn)}
          </p>
        </div>
        <button
          onClick={() => navigate('/')}
          className="btn btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}
        >
          {lang === 'ar' ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
          {t('العودة إلى لوحة التحكم', 'Back to Dashboard')}
        </button>
      </div>
    </div>
  );
}
