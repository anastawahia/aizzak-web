import { useState } from 'react';
import { Bell } from 'lucide-react';
import { useSettings } from '../contexts/SettingsContext';

/**
 * Header notifications bell + dropdown panel. Self-contained (manages its own
 * open state). Currently shows an empty state; wire real notifications here.
 */
export default function NotificationsBell() {
  const { t } = useSettings();
  const [open, setOpen] = useState(false);

  return (
    <div style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={`rag-header-icon-btn${open ? ' active' : ''}`}
        aria-label={t('الإشعارات', 'Notifications')}
        title={t('الإشعارات', 'Notifications')}
      >
        <Bell size={20} />
      </button>
      {open && (
        <>
          <div className="rag-menu-backdrop" onClick={() => setOpen(false)} />
          <div className="rag-notif-panel">
            <div className="rag-notif-head">{t('الإشعارات', 'Notifications')}</div>
            <div className="rag-notif-empty">
              <Bell size={26} style={{ opacity: 0.4, marginBottom: '0.5rem' }} />
              <p>{t('لا توجد إشعارات جديدة', 'No new notifications')}</p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
