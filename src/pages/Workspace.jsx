import { useEffect, useRef, useState } from 'react';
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
    recommended: true,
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

const AGENT_ORDER = [
  'rag_agent',
  'file_editing_agent',
  'data_analysis_agent',
  'image_agent',
  'video_agent',
];

function agentPresentation(key) {
  return AGENT_PRESENTATION[key] || {
    icon: Bot,
    color: '#60a5fa',
  };
}

function sortAgents(agents) {
  const order = new Map(AGENT_ORDER.map((key, index) => [key, index]));
  return [...agents].sort((a, b) => (
    (order.get(a.key) ?? AGENT_ORDER.length) - (order.get(b.key) ?? AGENT_ORDER.length)
  ));
}

function formatCapability(capability, lang) {
  const words = capability.replaceAll('_', ' ').replaceAll('.', ' ');
  if (lang === 'ar') {
    const labels = {
      chat: 'محادثة ذكية',
      retrieval: 'استرجاع المعرفة',
      citations: 'إجابات موثقة',
      files: 'التعامل مع الملفات',
      file_search: 'بحث في الملفات',
      document_search: 'بحث في المستندات',
      file_editing: 'تعديل الملفات',
      data_analysis: 'تحليل البيانات',
      image_generation: 'توليد الصور',
      video_generation: 'توليد الفيديو',
    };
    return labels[capability] || words;
  }

  return words.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getAgentLoadErrorKind(loadError) {
  const status = loadError?.response?.status;
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (!loadError?.response) return 'unreachable';
  return 'server';
}

function suggestAgentKey(query, agents) {
  const value = query.trim().toLowerCase();
  if (!value) return '';

  const keywordGroups = [
    ['image_agent', /\b(image|images|picture|visual|design)\b|صور|صورة|تصميم|مرئي/],
    ['video_agent', /\b(video|clip|movie|animation)\b|فيديو|مقطع|تحريك/],
    ['data_analysis_agent', /\b(data|analysis|analyze|spreadsheet|csv|report)\b|بيانات|تحليل|جدول|تقرير/],
    ['file_editing_agent', /\b(edit|write|draft|file|document|content)\b|تعديل|تحرير|كتابة|ملف|مستند|محتوى/],
    ['rag_agent', /\b(search|knowledge|question|answer|research|citation)\b|بحث|معرفة|سؤال|إجابة|مصدر|استشهاد/],
  ];

  const keywordMatch = keywordGroups.find(([, pattern]) => pattern.test(value));
  if (keywordMatch && agents.some((agent) => agent.key === keywordMatch[0])) {
    return keywordMatch[0];
  }

  const textMatch = agents.find((agent) => (
    [agent.name, agent.description, ...(agent.capabilities || [])]
      .join(' ')
      .toLowerCase()
      .includes(value)
  ));
  return textMatch?.key
    || agents.find((agent) => agent.key === 'rag_agent')?.key
    || agents[0]?.key
    || '';
}

export default function Workspace() {
  const [agents, setAgents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [taskQuery, setTaskQuery] = useState('');
  const [suggestedAgentKey, setSuggestedAgentKey] = useState('');
  const taskInputRef = useRef(null);
  const navigate = useNavigate();
  const { t, lang } = useSettings();
  const DirectionArrow = lang === 'ar' ? ArrowLeft : ArrowRight;
  const sortedAgents = sortAgents(agents);
  const availableAgentCount = sortedAgents.filter((agent) => Boolean(agentPresentation(agent.key).href)).length;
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

  const handleTaskSubmit = (event) => {
    event.preventDefault();
    const suggestion = suggestAgentKey(taskQuery, sortedAgents);
    setSuggestedAgentKey(suggestion);

    if (!taskQuery.trim()) {
      taskInputRef.current?.focus();
      return;
    }

    if (suggestion) {
      requestAnimationFrame(() => {
        document.getElementById(`workspace-agent-${suggestion}`)?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      });
    }
  };

  return (
    <div className="workspace-page">
      <AppHeader
        brandTo="/"
        subtitle={t('مساحة عملك الذكية', 'Your intelligent workspace')}
      />

      <main className="workspace-main">
        <section className="workspace-intro animate-fade-in">
          <div className="workspace-heading">
            <div>
              <h2>
                {t('ابدأ مع ', 'Start with the ')}
                <span>{t('الوكيل المناسب.', 'right agent.')}</span>
              </h2>
              <p>
                {t(
                  'اختر وكيلاً متخصصاً لمهمتك، أو صف ما تحتاج إليه ودع AIZZAK يرشدك إلى نقطة البداية.',
                  'Choose a specialized AI agent for your task, or describe what you need and let AIZZAK guide you.',
                )}
              </p>
            </div>
            {!loading && !error && (
              <span className="workspace-agent-count">
                <i aria-hidden="true" />
                {t(`${availableAgentCount} وكلاء متاحون`, `${availableAgentCount} agents available`)}
              </span>
            )}
          </div>

          <form className="workspace-task-bar" onSubmit={handleTaskSubmit}>
            <Sparkles size={20} aria-hidden="true" />
            <input
              ref={taskInputRef}
              value={taskQuery}
              onChange={(event) => {
                setTaskQuery(event.target.value);
                setSuggestedAgentKey('');
              }}
              aria-label={t('صف مهمتك', 'Describe your task')}
              placeholder={t('صف ما تريد إنجازه...', 'Describe what you want to accomplish...')}
            />
            <button type="submit">
              <span>{t('ابحث عن وكيل', 'Find an agent')}</span>
              <DirectionArrow size={18} />
            </button>
          </form>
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
          <section className="workspace-agents" aria-labelledby="workspace-agents-title">
            <div className="workspace-section-heading">
              <h2 id="workspace-agents-title">{t('الوكلاء المتاحون', 'Available agents')}</h2>
              <span>{t('اختر بطاقة لفتح الوكيل', 'Select a card to open the agent')}</span>
            </div>

            <div className="workspace-agent-grid">
              {sortedAgents.map((agent, index) => {
                const presentation = agentPresentation(agent.key);
                const Icon = presentation.icon;
                const available = Boolean(presentation.href);
                const featured = agent.key === 'rag_agent';
                const title = lang === 'ar' && presentation.titleAr
                  ? presentation.titleAr
                  : agent.name;
                const description = lang === 'ar' && presentation.descriptionAr
                  ? presentation.descriptionAr
                  : agent.description;

                return (
                  <button
                    key={agent.key}
                    id={`workspace-agent-${agent.key}`}
                    className={`workspace-agent-card animate-fade-in${available ? ' is-available' : ''}${featured ? ' is-featured' : ''}${suggestedAgentKey === agent.key ? ' is-suggested' : ''}`}
                    style={{ '--agent-color': presentation.color, animationDelay: `${index * 55}ms` }}
                    type="button"
                    disabled={!available}
                    onClick={() => available && navigate(presentation.href)}
                    aria-label={available
                      ? t(`فتح ${title}`, `Open ${title}`)
                      : t(`${title}، قريباً`, `${title}, coming soon`)}
                  >
                    <div className="workspace-agent-card-top">
                      <div className="workspace-agent-icon">
                        <Icon size={22} />
                      </div>
                      {presentation.recommended && (
                        <span className="workspace-agent-status is-recommended">
                          <Sparkles size={11} />
                          <span>{t('ابدأ من هنا', 'Start here')}</span>
                        </span>
                      )}
                    </div>

                    <div className="workspace-agent-copy">
                      <h3>{title}</h3>
                      <p>{description}</p>
                    </div>

                    <div className="workspace-agent-footer">
                      <span>
                        {available
                          ? agent.capabilities.slice(0, 2).map((capability) => formatCapability(capability, lang)).join(' · ')
                          : t('قريباً', 'Coming soon')}
                      </span>
                      {available && (
                        <span className="workspace-open-agent" aria-hidden="true">
                          <DirectionArrow size={16} />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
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
