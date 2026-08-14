import { BrowserRouter as Router, Routes, Route, Navigate, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Workspace from './pages/Workspace';
import Chat from './pages/Chat';
import VerifyEmail from './pages/VerifyEmail';
import AdminAccessGate from './features/admin/pages/AdminAccessGate';
import GmailSuccess from './pages/GmailSuccess';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import Security from './pages/Security';
import Status from './pages/Status';
import Contact from './pages/Contact';
import Rag from './pages/Rag';
import ScrollToTop from './components/ScrollToTop';

const PrivateRoute = ({ children }) => {
  const { currentUser, dbUser } = useAuth();
  if (!currentUser) return <Navigate to="/login" />;
  if (!currentUser.emailVerified) return <Navigate to="/verify-email" />;
  // dbUser.is_disabled is set when the backend returns 403 for a disabled account
  if (dbUser?.is_disabled) return <Navigate to="/login" />;
  return children;
};

const AdminRoute = () => {
  const { currentUser, dbUser } = useAuth();
  if (!currentUser) return <Navigate to="/login" />;
  if (!currentUser.emailVerified) return <Navigate to="/verify-email" />;
  if (dbUser?.is_disabled) return <Navigate to="/login" />;
  // The RBAC decision comes from the authenticated backend context, never
  // from the legacy synthetic `is_admin` field.
  return <AdminAccessGate />;
};

// The legacy summary page talked to endpoints AIZZAK does not expose
// (BE-RAG-009…012). Its bookmarks land back on the conversation, which shows
// the same capabilities as pending instead of failing on every action.
const SummarizeRoute = () => {
  const { agentId } = useParams();
  return <Navigate to={agentId ? `/rag/${agentId}` : '/rag'} replace />;
};

function App() {
  return (
    <Router>
      <ScrollToTop />
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/admin" element={<AdminRoute />} />
          <Route path="/" element={
            <PrivateRoute>
              <Workspace />
            </PrivateRoute>
          } />
          <Route path="/dashboard" element={
            <PrivateRoute>
              <Dashboard />
            </PrivateRoute>
          } />
          <Route path="/chat/:agentId" element={
            <PrivateRoute>
              <Chat />
            </PrivateRoute>
          } />
          <Route path="/rag" element={
            <PrivateRoute>
              <Rag />
            </PrivateRoute>
          } />
          <Route path="/rag/:agentId" element={
            <PrivateRoute>
              <Rag />
            </PrivateRoute>
          } />
          <Route path="/rag/summarize/:agentId" element={
            <PrivateRoute>
              <SummarizeRoute />
            </PrivateRoute>
          } />
          <Route path="/agent/:type" element={
            <PrivateRoute>
              <Rag />
            </PrivateRoute>
          } />
          <Route path="/gmail-success" element={<GmailSuccess />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/security" element={<Security />} />
          <Route path="/status" element={<Status />} />
          <Route path="/contact" element={<Contact />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
