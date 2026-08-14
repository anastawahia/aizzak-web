import { useState } from 'react';
import { User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

/**
 * Shared user avatar: shows the user's photo, or a circular fallback with their
 * first initial (and a generic icon if neither is available). Reads the user
 * straight from AuthContext so callers don't have to pass it.
 */
export default function UserAvatar({ size, className = '', onClick, title }) {
  const { dbUser, currentUser } = useAuth();
  const [error, setError] = useState(false);
  const initial = (dbUser?.username?.[0] || currentUser?.email?.[0])?.toUpperCase();
  // When no size is given, defer to the CSS class (.rag-user-avatar) so the
  // header's responsive sizing keeps working.
  const dim = size ? { width: `${size}px`, height: `${size}px` } : undefined;

  const inner = dbUser?.photo_url && !error ? (
    <img
      src={dbUser.photo_url}
      alt="avatar"
      className={`rag-user-avatar ${className}`}
      style={dim}
      onError={() => setError(true)}
    />
  ) : (
    <div className={`rag-user-avatar rag-user-avatar-fallback ${className}`} style={dim}>
      {initial || <User size={size ? Math.round(size * 0.5) : 18} />}
    </div>
  );

  if (!onClick) return inner;
  return (
    <button
      onClick={onClick}
      title={title || dbUser?.username || currentUser?.email}
      style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', borderRadius: '50%' }}
    >
      {inner}
    </button>
  );
}
