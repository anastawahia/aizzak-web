import { Clock3 } from 'lucide-react';
import { useSettings } from '../../../contexts/SettingsContext';
import { ADMIN_CAPABILITIES } from '../capabilities';

export default function AdminPendingAction({ capabilityId }) {
  const { t } = useSettings();
  const capability = ADMIN_CAPABILITIES[capabilityId];
  if (!capability) return null;

  return (
    <span className="rag-backend-pending" title={`${capabilityId}: ${t(capability.descriptionAr, capability.descriptionEn)}`}>
      <Clock3 size={14} />
      <span>{t('بانتظار backend', 'Backend pending')}</span>
      <code>{capabilityId}</code>
    </span>
  );
}
