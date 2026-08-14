import { Link, useLocation } from 'react-router-dom';
import { useSettings } from '../contexts/SettingsContext';
import { FOOTER_LINKS, COPYRIGHT } from '../config/footer';

/**
 * Shared site footer: copyright + the standard links. Uses react-router <Link>
 * (client-side nav, no full reload). `variant`:
 *   - 'row' (default): space-between row, used inside the RAG shell.
 *   - 'page': stacked + centered with extra top margin, for scrollable pages.
 */
export default function AppFooter({ variant = 'row' }) {
  const { t } = useSettings();
  const location = useLocation();

  // Footer pages (Terms/Privacy/…) link to each other, so a plain history back
  // would bounce between them. Record the page the user entered from and keep
  // it preserved while hopping between footer pages, so BackButton returns to
  // that origin instead of a sibling footer page.
  const footerPaths = FOOTER_LINKS.map((l) => l.path);
  const onFooterPage = footerPaths.includes(location.pathname);
  const from = onFooterPage
    ? (location.state?.from ?? '/')
    : location.pathname + location.search;

  return (
    <footer className={`app-footer app-footer-${variant}`}>
      <span>{COPYRIGHT}</span>
      <div className="app-footer-links">
        {FOOTER_LINKS.map((l) => (
          <Link key={l.path} to={l.path} state={{ from }}>{t(l.labelAr, l.labelEn)}</Link>
        ))}
      </div>
    </footer>
  );
}
