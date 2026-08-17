import { useSettings } from '../../../contexts/SettingsContext';
import { SPACE_QUOTA_BYTES } from '../api';
import { formatBytes, quotaLevel } from '../quota';

/**
 * One space's storage against the 1 GiB ceiling.
 *
 * `bytesUsed` always comes from the server's last answer — never from a local
 * sum of the file rows next to it. A client-side total drifts the moment
 * another tab uploads or a delete lands, and a quota meter that disagrees with
 * the server is worse than no meter at all (frontend plan §ف-٧).
 */
export default function SpaceQuotaBar({ bytesUsed }) {
  const { t } = useSettings();
  const used = Math.max(0, Number(bytesUsed) || 0);
  const level = quotaLevel(used);
  // Clamped so a space the server let past the ceiling still renders a bar
  // rather than one overflowing its track.
  const percent = Math.min(100, (used / SPACE_QUOTA_BYTES) * 100);

  return (
    <div className={`rag-quota rag-quota-${level}`}>
      <div className="rag-quota-head">
        <span>{`${formatBytes(used)} / ${formatBytes(SPACE_QUOTA_BYTES)}`}</span>
        <span>{`${percent.toFixed(percent < 10 ? 1 : 0)}%`}</span>
      </div>
      <div
        className="rag-progress-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-label={t('المساحة المستخدمة من حصّة الوحدة', 'Storage used of the space quota')}
      >
        <span style={{ width: `${percent}%` }} />
      </div>
      {level !== 'ok' && (
        <p className="rag-scope-note">
          {level === 'critical'
            ? t('الوحدة ممتلئة تقريباً. احذف ملفات قبل رفع المزيد.', 'This space is nearly full. Delete files before uploading more.')
            : t('اقتربت الوحدة من حصّتها.', 'This space is approaching its quota.')}
        </p>
      )}
    </div>
  );
}
