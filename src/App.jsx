import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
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
// (BE-RAG-009…012). Its bookmarks land on the spaces index, since a summary
// belongs to a document inside a space that this URL cannot name.
const SummarizeRoute = () => <Navigate to="/rag" replace />;

// `/rag/:agentId` addressed a conversation directly, back when conversations
// were not inside anything. There is no longer a URL that can be built from
// that id alone — a conversation is now reached through its space — and the
// conversations those bookmarks named were wiped on 2026-08-16 regardless. So
// the old shape redirects to the index rather than 404ing, the same treatment
// `SummarizeRoute` gives its own retired links.
const LegacyConversationRoute = () => <Navigate to="/rag" replace />;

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
          <Route path="/rag/s/:spaceId" element={
            <PrivateRoute>
              <Rag />
            </PrivateRoute>
          } />
          <Route path="/rag/s/:spaceId/:conversationId" element={
            <PrivateRoute>
              <Rag />
            </PrivateRoute>
          } />
          {/* Declared AFTER `/rag/s/...` so the literal segment wins; react-router
              ranks static segments above dynamic ones, but the order also keeps
              the intent readable. */}
          <Route path="/rag/summarize/:agentId" element={
            <PrivateRoute>
              <SummarizeRoute />
            </PrivateRoute>
          } />
          <Route path="/rag/:agentId" element={
            <PrivateRoute>
              <LegacyConversationRoute />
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
