import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Reset the window scroll to the top on every route change. Without this,
 * react-router keeps the previous page's scroll position, so navigating from a
 * footer link at the bottom of a long page would land mid-page instead of at
 * the top. Renders nothing.
 */
export default function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}
