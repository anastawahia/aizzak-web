import { createContext, useContext, useEffect, useState } from 'react';
import { auth, storage } from '../firebase';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  reauthenticateWithCredential,
  EmailAuthProvider,
  updateProfile,
} from 'firebase/auth';
import { getDownloadURL, ref, uploadString } from 'firebase/storage';
import {
  disconnectGmail as disconnectGmailConnection,
  getGmailAuthUrl as createGmailAuthUrl,
  getGmailStatus as fetchGmailStatus,
  getMeContext,
  logoutCurrentSession,
  patchWorkspace,
  recordSessionHeartbeat,
  syncUser,
} from '../api';
import { setAccountDisabledHandler } from '../api/http';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [dbUser, setDbUser] = useState(null);
  const [permissions, setPermissions] = useState([]);
  const [isDisabled, setIsDisabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [, setProfileRevision] = useState(0);

  useEffect(() => {
    setAccountDisabledHandler(() => {
      setIsDisabled(true);
      setDbUser((user) => user ? { ...user, is_disabled: true } : user);
    });
    return () => setAccountDisabledHandler(undefined);
  }, []);

  async function signup(email, password, username = null) {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    if (username?.trim()) {
      await updateProfile(userCredential.user, { displayName: username.trim() });
    }
    // Retry up to 3 times — same as Android
    for (let i = 0; i < 3; i++) {
      try {
        await sendEmailVerification(userCredential.user);
        break;
      } catch (e) {
        if (i < 2) await new Promise(r => setTimeout(r, 1500));
        else console.warn('[Auth] sendEmailVerification failed after 3 attempts:', e?.message);
      }
    }
    return userCredential;
  }

  async function login(email, password) {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    if (!userCredential.user.emailVerified) {
      await signOut(auth);
      const err = new Error('email-not-verified');
      err.code = 'auth/email-not-verified';
      throw err;
    }
    return userCredential;
  }

  async function resendVerificationEmail() {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }

  async function resetPassword(email) {
    await sendPasswordResetEmail(auth, email);
  }

  async function deleteAccount(password) {
    if (!auth.currentUser) return;
    const credential = EmailAuthProvider.credential(auth.currentUser.email, password);
    await reauthenticateWithCredential(auth.currentUser, credential);
    // Deleting the Firebase identity before the platform data is removed would
    // orphan a workspace and its secrets. The server-side erasure workflow is
    // intentionally not enabled until its data-retention policy is finalized.
    throw new Error('Account deletion is temporarily unavailable.');
  }

  async function updateUsername(newUsername) {
    if (!auth.currentUser) return;
    const name = newUsername.trim();
    const workspace = await patchWorkspace(name);
    await updateProfile(auth.currentUser, { displayName: name });
    setDbUser((user) => ({
      ...user,
      id: workspace.id,
      username: workspace.name,
      created_at: workspace.created_at,
      is_disabled: workspace.status !== 'active',
    }));
    setProfileRevision((revision) => revision + 1);
  }

  async function updatePhoto(base64) {
    if (!auth.currentUser) return;
    const photoRef = ref(storage, `profile/${auth.currentUser.uid}`);
    await uploadString(photoRef, base64, 'data_url');
    const photoUrl = await getDownloadURL(photoRef);
    await updateProfile(auth.currentUser, { photoURL: photoUrl });
    setDbUser((user) => user ? { ...user, photo_url: photoUrl } : user);
    setProfileRevision((revision) => revision + 1);
  }

  async function getGmailAuthUrl() {
    return createGmailAuthUrl();
  }

  async function getGmailStatus() {
    return fetchGmailStatus();
  }

  async function disconnectGmail() {
    return disconnectGmailConnection();
  }

  async function logout() {
    const user = auth.currentUser;
    if (user?.emailVerified) {
      try {
        await logoutCurrentSession();
      } catch (error) {
        console.warn('[Auth] backend session invalidation failed:', error?.message);
      }
    }
    setIsDisabled(false);
    setDbUser(null);
    setPermissions([]);
    // Delete unverified Firebase accounts on logout — same as Android
    if (user && !user.emailVerified) {
      user.delete().catch(e => console.warn('[Auth] delete unverified user:', e?.message));
    }
    await signOut(auth);
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      // Delete stale unverified accounts (created >10 min ago) — same as Android
      if (user && !user.emailVerified) {
        const createdAt = user.metadata?.creationTime;
        const ageMinutes = createdAt ? (Date.now() - new Date(createdAt).getTime()) / 60000 : 0;
        if (ageMinutes > 10) {
          try { await user.delete(); } catch (e) { console.warn('[Auth] could not delete stale account:', e?.message); }
          setCurrentUser(null);
          setDbUser(null);
          setPermissions([]);
          setIsDisabled(false);
          setLoading(false);
          return;
        }
      }

      setCurrentUser(user);

      if (!user || !user.emailVerified) {
        setDbUser(null);
        setPermissions([]);
        setIsDisabled(false);
        setLoading(false);
        return;
      }

      try {
        const [backendUser, accessContext] = await Promise.all([
          syncUser(user.uid, user.email || '', null),
          getMeContext().catch((error) => {
            // Failing closed keeps administrative UI hidden when the
            // authoritative permission context cannot be verified.
            console.warn('[Auth] permission context unavailable:', error?.message);
            return null;
          }),
        ]);
        const hydrated = {
          ...backendUser,
          username: backendUser.username || user.displayName || user.email?.split('@')[0] || '',
          photo_url: user.photoURL || backendUser.photo_url,
        };
        setDbUser(hydrated);
        setPermissions(accessContext?.permissions || []);
        setIsDisabled(hydrated.is_disabled);
      } catch (error) {
        // Keep Firebase-authenticated navigation usable while the API reports its
        // own problem state on each page. This fallback contains no authority.
        console.error('[Auth] workspace synchronization failed:', error?.message);
        setDbUser({
          id: user.uid,
          firebase_uid: user.uid,
          email: user.email || '',
          username: user.displayName || user.email?.split('@')[0] || '',
          photo_url: user.photoURL || null,
          is_admin: false,
          is_disabled: false,
          created_at: user.metadata?.creationTime || new Date().toISOString(),
        });
        setPermissions([]);
        setIsDisabled(false);
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  // Poll Firebase every 3s when user is logged in but email not verified yet
  useEffect(() => {
    if (!currentUser || currentUser.emailVerified) return;

    const interval = setInterval(async () => {
      await auth.currentUser?.reload();
      const refreshed = auth.currentUser;
      if (refreshed && refreshed.emailVerified) {
        clearInterval(interval);
        window.location.href = '/';
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [currentUser]);

  // Presence is intentionally an explicit, low-rate browser heartbeat rather
  // than an inference from unrelated API calls. The backend timestamps it and
  // treats a heartbeat newer than two minutes as online.
  useEffect(() => {
    if (!currentUser?.emailVerified) return undefined;

    let active = true;
    const pulse = () => {
      if (active && document.visibilityState === 'visible') {
        recordSessionHeartbeat().catch((error) => {
          console.warn('[Auth] presence heartbeat failed:', error?.message);
        });
      }
    };
    pulse();
    const interval = window.setInterval(pulse, 60_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') pulse();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [currentUser]);

  const value = {
    currentUser,
    dbUser,
    permissions,
    isPlatformAdmin: permissions.includes('platform:admin'),
    isDisabled,
    setIsDisabled,
    signup,
    login,
    logout,
    resendVerificationEmail,
    resetPassword,
    updateUsername,
    updatePhoto,
    deleteAccount,
    getGmailAuthUrl,
    getGmailStatus,
    disconnectGmail,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
