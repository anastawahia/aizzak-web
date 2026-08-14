import { useEffect, useState } from 'react';
import { AlertTriangle, Cpu, MemoryStick, Thermometer, Zap } from 'lucide-react';
import { getSystemStats } from '../api/system';

const POLL_MS = 5000;
const HISTORY_MAX = 60; // ~5 minutes of samples at 5s

const GREEN = '#22c55e';
const AMBER = '#f59e0b';

function pctColor(p) {
  if (p == null || Number.isNaN(Number(p))) return 'var(--text-secondary)';
  if (p < 60) return GREEN;
  if (p < 85) return AMBER;
  return 'var(--danger-color)';
}

function tempColor(c) {
  if (c == null) return 'var(--text-secondary)';
  if (c < 70) return GREEN;
  if (c < 85) return AMBER;
  return 'var(--danger-color)';
}

function RingGauge({ percent, label }) {
  const size = 96;
  const stroke = 9;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, Number(percent) || 0));
  return (
    <div className="admin-ring" role="img" aria-label={`${label}: ${Math.round(p)}%`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--border-color)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={pctColor(p)} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${(p / 100) * circ} ${circ}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray 0.5s ease, stroke 0.5s ease' }}
        />
      </svg>
      <div className="admin-ring-center">
        <span className="admin-ring-value">{Math.round(p)}<small>%</small></span>
        <span className="admin-ring-label">{label}</span>
      </div>
    </div>
  );
}

function StatRow({ label, valueText, percent }) {
  return (
    <div>
      <div className="admin-statrow-top">
        <span>{label}</span>
        <strong dir="ltr">{valueText}</strong>
      </div>
      {percent != null && (
        <div className="admin-bar">
          <span style={{ width: `${Math.max(0, Math.min(100, percent))}%`, background: pctColor(percent) }} />
        </div>
      )}
    </div>
  );
}

function Sparkline({ values, caption }) {
  const has = values.length >= 2;
  const points = has
    ? values.map((v, i) => `${(i / (values.length - 1)) * 100},${100 - Math.max(0, Math.min(100, v))}`)
    : [];
  const last = has ? values[values.length - 1] : null;
  return (
    <div>
      {has ? (
        <svg className="admin-spark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={`0,100 ${points.join(' ')} 100,100`} fill={pctColor(last)} opacity="0.12" />
          <polyline points={points.join(' ')} fill="none" stroke={pctColor(last)} strokeWidth="2" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : (
        <div className="admin-spark admin-spark-empty">…</div>
      )}
      <div className="admin-spark-cap">{caption}</div>
    </div>
  );
}

function MonitorCard({ icon, title, chip, children }) {
  return (
    <div className="glass-panel admin-mon-card">
      <div className="admin-mon-card-head">
        <span className="admin-mon-title">{icon} {title}</span>
        {chip}
      </div>
      {children}
    </div>
  );
}

function Unavailable({ message, detail }) {
  return (
    <div className="admin-mon-unavailable">
      <AlertTriangle size={22} />
      <p>{message}</p>
      {detail && <code dir="ltr">{detail}</code>}
    </div>
  );
}

// The System Monitor tab: live CPU / memory / GPU cards over BE-ADM-007.
export default function PlatformSystemPanel({ t }) {
  const [stats, setStats] = useState(null);
  // null = healthy · '' = generic failure · string = backend detail message.
  // Only a failed REQUEST lands here; a section the server could not read is
  // reported inside the reading itself and stays inside its own card.
  const [error, setError] = useState(null);
  // The sparkline series. Updated in the same handler as `stats`, so React
  // batches both into the one render the new sample already causes.
  const [history, setHistory] = useState([]);

  useEffect(() => {
    let stopped = false;
    let timer = null;

    async function tick() {
      if (stopped || document.hidden) return;
      try {
        const data = await getSystemStats();
        if (stopped) return;
        setHistory((current) => [
          ...current.slice(-(HISTORY_MAX - 1)),
          {
            cpu: data.cpu?.usage_percent ?? null,
            memory: data.memory?.used_percent ?? null,
            gpus: Object.fromEntries(data.gpus.map((gpu) => [gpu.index, gpu.utilization_percent])),
          },
        ]);
        setStats(data);
        setError(null);
        timer = setTimeout(tick, POLL_MS);
      } catch (err) {
        if (stopped) return;
        setError(err?.response?.data?.detail ?? '');
        // Back off rather than hammer: a rate-limited or failing admin API is
        // exactly the moment not to add 12 requests a minute to it.
        timer = setTimeout(tick, err?.response?.status === 429 ? 30000 : POLL_MS * 2);
      }
    }

    tick();
    const onVisibility = () => {
      if (!document.hidden) {
        clearTimeout(timer);
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const series = (pick) => history.map(pick).filter((v) => v != null);
  const { cpu, memory } = stats ?? {};
  const sampledAt = stats ? new Date(stats.sampled_at) : null;

  return (
    <>
      <div className="admin-mon-head">
        <span className={`admin-live-dot${error !== null ? ' err' : ''}`} />
        <span>
          {sampledAt
            ? t(`آخر قياس ${sampledAt.toLocaleTimeString('ar-EG')}`, `Sampled ${sampledAt.toLocaleTimeString('en-US')}`)
            : t('جارٍ القياس…', 'Measuring…')}
        </span>
        <span>·</span>
        <span>{t('يُحدَّث كل 5 ثوانٍ', 'Refreshes every 5s')}</span>
        {/* Named, not decorative: this is the one reading in the panel whose
            answer depends on which replica served the request. */}
        {stats && <><span>·</span><span dir="ltr">{stats.host}</span></>}
      </div>

      {error !== null && (
        <div className="admin-mon-error">
          <AlertTriangle size={15} />
          {error || t('تعذّر جلب القياسات — تُعاد المحاولة تلقائيًا', "Couldn't fetch stats — retrying automatically")}
        </div>
      )}

      {!stats ? (
        <div className="glass-panel admin-mon-placeholder">
          {error === null ? t('جارٍ تحميل قياسات النظام…', 'Loading system stats…') : t('لا قياسات بعد', 'No readings yet')}
        </div>
      ) : (
        <div className="admin-mon-grid">
          {/* One card per accelerator — never summed: the fault this page is
              opened for is usually one card out of step with its siblings. */}
          {stats.gpus.map((gpu) => (
            <MonitorCard
              key={gpu.index}
              icon={<Zap size={17} />}
              title={t(`معالج الرسوميات ${gpu.index}`, `GPU ${gpu.index}`)}
              chip={gpu.temperature_celsius != null && (
                <span className="admin-temp-chip" style={{ color: tempColor(gpu.temperature_celsius) }}>
                  <Thermometer size={13} /> <span dir="ltr">{gpu.temperature_celsius}°C</span>
                </span>
              )}
            >
              <div className="admin-mon-body">
                <RingGauge percent={gpu.memory_used_percent} label={t('الذاكرة', 'Memory')} />
                <div className="admin-mon-rows">
                  <StatRow label={t('اسم البطاقة', 'Model')} valueText={gpu.name} />
                  <StatRow
                    label={t('استغلال المعالج', 'GPU utilization')}
                    valueText={`${gpu.utilization_percent}%`}
                    percent={gpu.utilization_percent}
                  />
                  <StatRow
                    label={t('الذاكرة المستخدمة', 'Memory used')}
                    valueText={`${gpu.memory_used_gb} / ${gpu.memory_total_gb} GB`}
                    percent={gpu.memory_used_percent}
                  />
                  <StatRow
                    label={t('نشاط وحدة الذاكرة', 'Memory activity')}
                    valueText={`${gpu.memory_utilization_percent}%`}
                    percent={gpu.memory_utilization_percent}
                  />
                  {gpu.power_watts != null && (
                    <StatRow label={t('سحب الطاقة', 'Power draw')} valueText={`${gpu.power_watts} W`} />
                  )}
                </div>
              </div>
              <Sparkline
                values={series((sample) => sample.gpus[gpu.index] ?? null)}
                caption={t('استغلال GPU — آخر 5 دقائق', 'GPU utilization — last 5 min')}
              />
            </MonitorCard>
          ))}

          {/* An empty list with no error is a CPU-only host, not a fault —
              the contract keeps the two apart, so the page must too. */}
          {stats.gpus.length === 0 && (
            <MonitorCard icon={<Zap size={17} />} title={t('معالج الرسوميات (GPU)', 'GPU')}>
              {stats.gpu_error ? (
                <Unavailable
                  message={t('تعذّرت قراءة بطاقة الرسوميات على هذا الخادم', 'The GPU could not be read on this host')}
                  detail={stats.gpu_error}
                />
              ) : (
                <Unavailable message={t('لا توجد بطاقة رسوميات على هذا الخادم', 'This host has no GPU')} />
              )}
            </MonitorCard>
          )}

          <MonitorCard icon={<MemoryStick size={17} />} title={t('الذاكرة (RAM)', 'Memory (RAM)')}>
            {memory ? (
              <>
                <div className="admin-mon-body">
                  <RingGauge percent={memory.used_percent} label={t('الاستخدام', 'Used')} />
                  <div className="admin-mon-rows">
                    <StatRow
                      label={t('المستخدم', 'Used')}
                      valueText={`${memory.used_gb} / ${memory.total_gb} GB`}
                      percent={memory.used_percent}
                    />
                    <StatRow label={t('المتاح', 'Available')} valueText={`${memory.available_gb} GB`} />
                    {/* Shown beside "used" on purpose: the cache is why the
                        used figure is not simply total minus free. */}
                    <StatRow label={t('الكاش القابل للاسترداد', 'Reclaimable cache')} valueText={`${memory.cached_gb} GB`} />
                    {memory.limit_gb != null && (
                      <StatRow
                        label={t('سقف الحاوية', 'Container limit')}
                        valueText={`${memory.limit_gb} GB`}
                      />
                    )}
                  </div>
                </div>
                <Sparkline
                  values={series((sample) => sample.memory)}
                  caption={t('استخدام الذاكرة — آخر 5 دقائق', 'Memory usage — last 5 min')}
                />
              </>
            ) : (
              <Unavailable message={t('تعذّرت قراءة الذاكرة', 'Memory could not be read')} detail={stats.memory_error} />
            )}
          </MonitorCard>

          <MonitorCard icon={<Cpu size={17} />} title={t('المعالج (CPU)', 'CPU')}>
            {cpu ? (
              <>
                <div className="admin-mon-body">
                  <RingGauge percent={cpu.usage_percent} label={t('الاستخدام', 'Usage')} />
                  <div className="admin-mon-rows">
                    {/* The window is part of the number: the same host reads
                        very differently over 150ms and over five seconds. */}
                    <StatRow
                      label={t(`الاستخدام خلال ${cpu.interval_seconds} ث`, `Usage over ${cpu.interval_seconds}s`)}
                      valueText={`${cpu.usage_percent}%`}
                      percent={cpu.usage_percent}
                    />
                    <StatRow label={t('عدد الأنوية', 'Cores')} valueText={String(cpu.cores)} />
                    {cpu.load_average && (
                      <StatRow
                        label={t('متوسط الحِمل (1/5/15 د)', 'Load average (1/5/15m)')}
                        valueText={cpu.load_average.join(' · ')}
                      />
                    )}
                  </div>
                </div>
                <Sparkline
                  values={series((sample) => sample.cpu)}
                  caption={t('استخدام المعالج — آخر 5 دقائق', 'CPU usage — last 5 min')}
                />
              </>
            ) : (
              <Unavailable message={t('تعذّرت قراءة المعالج', 'CPU could not be read')} detail={stats.cpu_error} />
            )}
          </MonitorCard>
        </div>
      )}
    </>
  );
}
