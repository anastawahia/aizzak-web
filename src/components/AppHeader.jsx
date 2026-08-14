import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Settings } from 'lucide-react';
import appLogo from '/applogo.png';
import { useSettings } from '../contexts/SettingsContext';
import SideMenu from './SideMenu';
import NotificationsBell from './NotificationsBell';
import UserAvatar from './UserAvatar';
import BackButton from './BackButton';

/**
 * Unified top bar shared by every page so the header is the same size and in the
 * same place everywhere. Renders the existing `.rag-header` markup/CSS.
 *
 * Variants:
 *   - 'app'  (default): brand + optional center title + optional leading buttons
 *     + optional counter + settings + notifications + avatar. Owns the SideMenu.
 *   - 'plain': brand + a Back button only (for public/legal pages — no account UI).
 *
 * Props:
 *   brandTo       where the logo navigates (default '/')
 *   showBackArrow overlay a back arrow on the logo (for "deeper" pages)
 *   subtitle      small line under "AIZZAK"
 *   center        node rendered as the centered title (e.g. conversation name)
 *   leading       extra buttons at the start of the right cluster (drawer toggles…)
 *   counter       a counter chip rendered before the settings gear
 *   hideBrandOnMobile  hide the AIZZAK name + welcome line on phones (≤600px).
 *                 Used by the chat views (agent + RAG) where the right-side
 *                 controls need the room; elsewhere the brand stays visible.
 */
export default function AppHeader({
  variant = 'app',
  brandTo = '/',
  showBackArrow = false,
  subtitle,
  center,
  leading,
  counter,
  hideBrandOnMobile = false,
}) {
  const navigate = useNavigate();
  const { t, lang } = useSettings();
  const [menuOpen, setMenuOpen] = useState(false);

  const BackArrow = lang === 'ar' ? ArrowRight : ArrowLeft;

  return (
    <header className={`rag-header${hideBrandOnMobile ? ' rag-header-compact' : ''}`}>
      <div className="rag-brand">
        <button
          onClick={() => navigate(brandTo)}
          className="rag-brand-logo-btn"
          aria-label={showBackArrow ? t('العودة', 'Back') : t('الرئيسية', 'Home')}
          title={showBackArrow ? t('العودة', 'Back') : t('الرئيسية', 'Home')}
        >
          {showBackArrow && <BackArrow size={32} className="rag-brand-back" />}
          <img src={appLogo} alt="AIZZAK" className="rag-brand-logo" />
        </button>
        <div className="rag-brand-text">
          <h1>AIZZAK</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>

      {center && <h2 className="rag-conv-title">{center}</h2>}

      <div className="rag-header-end">
        {variant === 'plain' ? (
          <BackButton />
        ) : (
          <>
            {leading}
            {counter}
            <button
              onClick={() => setMenuOpen(true)}
              className="rag-header-icon-btn"
              aria-label={t('الإعدادات', 'Settings')}
              title={t('الإعدادات', 'Settings')}
            >
              <Settings size={20} />
            </button>
            <NotificationsBell />
            <UserAvatar onClick={() => setMenuOpen(true)} />
          </>
        )}
      </div>

      {menuOpen && <SideMenu onClose={() => setMenuOpen(false)} />}
    </header>
  );
}
