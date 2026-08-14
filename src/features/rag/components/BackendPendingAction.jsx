import { Clock3 } from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import { RAG_CAPABILITIES } from '../api';

/** Visible, non-interactive representation of a feature blocked on AIZZAK. */
export default function BackendPendingAction({ capabilityId, compact = false }) {
  const { t } = useSettings();
  const capability = RAG_CAPABILITIES[capabilityId];
  // A capability that has landed renders nothing, so flipping the registry is
  // all a delivered endpoint needs — a stale badge can never outlive it.
  if (!capability || capability.status === 'available') return null;

  return (
    <span
      className={`rag-backend-pending${compact ? ' compact' : ''}`}
      title={`${capabilityId}: ${t(capability.descriptionAr, capability.descriptionEn)}`}
      aria-label={`${t('بانتظار backend', 'Backend pending')}: ${capabilityId}`}
    >
      <Clock3 size={compact ? 12 : 14} />
      <span>{t('بانتظار backend', 'Backend pending')}</span>
      <code>{capabilityId}</code>
    </span>
  );
}
