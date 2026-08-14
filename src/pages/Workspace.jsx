import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bot,
  Database,
  FileEdit,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Sparkles,
  Video,
} from 'lucide-react';
import { listWorkspaceAgents } from '../api';
import AppFooter from '../components/AppFooter';
import AppHeader from '../components/AppHeader';
import { useSettings } from '../contexts/SettingsContext';

const AGENT_PRESENTATION = {
  rag_agent: {
    icon: Database,
    color: '#38bdf8',
    href: '/rag',
    titleAr: 'وكيل المعرفة والبيانات',
    descriptionAr: 'اسأل ملفاتك وبيانات مساحة العمل واحصل على إجابات موثوقة من محتواها.',
  },
  file_editing_agent: {
    icon: FileEdit,
    color: '#a78bfa',
    href: '/dashboard',
    titleAr: 'وكيل تعديل الملفات',
    descriptionAr: 'أنشئ وكلاءك وأدر مهام تعديل الملفات والمحتوى من لوحة التحكم.',
  },
  data_analysis_agent: {
    icon: BarChart3,
    color: '#34d399',
    titleAr: 'وكيل تحليل البيانات',
    descriptionAr: 'حلّل ملفات البيانات واستخرج منها الإجابات والأنماط المهمة.',
  },
  image_agent: {
    icon: ImageIcon,
    color: '#fb7185',
    titleAr: 'وكيل توليد الصور',
    descriptionAr: 'حوّل وصفك إلى صور جديدة باستخدام نماذج التوليد المرئي.',
  },
  video_agent: {
    icon: Video,
    color: '#f59e0b',
    titleAr: 'وكيل توليد الفيديو',
    descriptionAr: 'أنشئ مقاطع فيديو من وصف واضح واترك مهمة التوليد للوكيل.',
  },
};

function agentPresentation(key) {
  return AGENT_PRESENTATION[key] || {
    icon: Bot,
    color: '#60a5fa',
  };
}

function getAgentLoadErrorKind(loadError) {
  const status = loadError?.response?.status;
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (!loadError?.response) return 'unreachable';
  return 'server';
}

export default function Workspace() {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { t, lang } = useSettings();
  const DirectionArrow = lang === 'ar' ? ArrowLeft : ArrowRight;
  const errorMessage = error === 'unauthorized'
    ? t(
      'تعذر التحقق من جلسة الدخول مع الخادم. أعد تسجيل الدخول ثم حاول مجدداً.',
      'The server could not verify your session. Sign in again and retry.',
    )
    : error === 'forbidden'
      ? t(
        'لا تملك مساحة العمل الحالية صلاحية عرض الوكلاء.',
        'This workspace is not allowed to view the agents.',
      )
      : error === 'unreachable'
        ? t(
          'تعذر الوصول إلى خادم AIZZAK. تحقق من تشغيل الخدمات ثم حاول مجدداً.',
          'The AIZZAK server is unreachable. Check the services and retry.',
        )
        : t(
          'تعذر تحميل الوكلاء من الخادم. حاول مجدداً بعد قليل.',
          'Could not load agents from the server. Try again shortly.',
        );

  const loadAgents = async () => {
    setLoading(true);
    setError('');
    try {
      setAgents(await listWorkspaceAgents());
    } catch (loadError) {
      console.error('Failed to load workspace agents:', loadError);
      setError(getAgentLoadErrorKind(loadError));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    listWorkspaceAgents()
      .then((data) => {
        if (active) setAgents(data);
      })
      .catch((loadError) => {
        console.error('Failed to load workspace agents:', loadError);
        if (active) setError(getAgentLoadErrorKind(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="workspace-page">
      <AppHeader
        brandTo="/"
        subtitle={t('مساحة عملك الذكية', 'Your intelligent workspace')}
      />

      <main className="workspace-main">
        <section className="workspace-hero animate-fade-in">
          <div className="workspace-eyebrow">
            <Sparkles size={16} />
            <span>{t('مساحة عمل AIZZAK', 'AIZZAK Workspace')}</span>
          </div>
          <h2>{t('ماذا تريد أن تنجز اليوم؟', 'What do you want to accomplish today?')}</h2>
          <p>
            {t(
              'اختر الوكيل الأنسب لمهمتك، وكل وكيل سيأخذك إلى مساحة عمل مخصصة.',
              'Choose the right agent for your task. Each one opens a workspace built for its job.',
            )}
          </p>
        </section>

        {loading ? (
          <div className="workspace-state" role="status">
            <Loader2 className="spin" size={30} />
            <span>{t('جارٍ تحميل الوكلاء...', 'Loading agents...')}</span>
          </div>
        ) : error ? (
          <div className="workspace-state workspace-error" role="alert">
            <p>{errorMessage}</p>
            <button className="btn btn-secondary" type="button" onClick={loadAgents}>
              <RefreshCw size={17} />
              {t('إعادة المحاولة', 'Try again')}
            </button>
          </div>
        ) : (
          <section className="workspace-agent-grid" aria-label={t('وكلاء مساحة العمل', 'Workspace agents')}>
            {agents.map((agent, index) => {
              const presentation = agentPresentation(agent.key);
              const Icon = presentation.icon;
              const available = Boolean(presentation.href);
              const title = lang === 'ar' && presentation.titleAr
                ? presentation.titleAr
                : agent.name;
              const description = lang === 'ar' && presentation.descriptionAr
                ? presentation.descriptionAr
                : agent.description;

              return (
                <article
                  key={agent.key}
                  className={`workspace-agent-card glass-panel animate-fade-in${available ? ' is-available' : ''}`}
                  style={{ '--agent-color': presentation.color, animationDelay: `${index * 55}ms` }}
                >
                  <div className="workspace-agent-card-top">
                    <div className="workspace-agent-icon">
                      <Icon size={26} />
                    </div>
                    <span className={`workspace-agent-status${available ? ' is-ready' : ''}`}>
                      {available ? t('متاح', 'Available') : t('قريباً', 'Coming soon')}
                    </span>
                  </div>

                  <div className="workspace-agent-copy">
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>

                  <div className="workspace-agent-capabilities">
                    {agent.capabilities.slice(0, 3).map((capability) => (
                      <span key={capability}>{capability.replaceAll('_', ' ')}</span>
                    ))}
                  </div>

                  <button
                    className={`workspace-agent-action${available ? '' : ' is-disabled'}`}
                    type="button"
                    disabled={!available}
                    onClick={() => available && navigate(presentation.href)}
                    aria-label={available ? t(`فتح ${title}`, `Open ${title}`) : undefined}
                  >
                    <span>{available ? t('فتح مساحة الوكيل', 'Open agent workspace') : t('قيد التطوير', 'In development')}</span>
                    {available && <DirectionArrow size={18} />}
                  </button>
                </article>
              );
            })}
          </section>
        )}

        {!loading && !error && agents.length === 0 && (
          <div className="workspace-state">
            <Bot size={30} />
            <span>{t('لا توجد وكلاء مسجلة في الخادم حالياً.', 'No agents are currently registered on the server.')}</span>
          </div>
        )}
      </main>

      <AppFooter variant="row" />
    </div>
  );
}
