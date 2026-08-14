import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { getAdminContext } from '../api/context';
import AdminPendingDashboard from './AdminPendingDashboard';

const PLATFORM_ADMIN_PERMISSION = 'platform:admin';

export default function AdminAccessGate() {
  const [state, setState] = useState({ loading: true, allowed: false });

  useEffect(() => {
    let active = true;

    getAdminContext()
      .then((context) => {
        if (active) {
          setState({
            loading: false,
            allowed: context.permissions.includes(PLATFORM_ADMIN_PERMISSION),
          });
        }
      })
      .catch(() => {
        // A permission check that cannot be completed must never grant access.
        if (active) setState({ loading: false, allowed: false });
      });

    return () => { active = false; };
  }, []);

  if (state.loading) {
    return <main className="feature-loading" aria-live="polite">Checking administrative access…</main>;
  }
  if (!state.allowed) return <Navigate to="/" replace />;
  return <AdminPendingDashboard />;
}
