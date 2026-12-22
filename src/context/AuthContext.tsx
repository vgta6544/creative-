import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  User,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { logActivity } from '../lib/cmsService';

const BOOTSTRAP_ADMIN_EMAIL = 'vgta6544@gmail.com';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isBootstrappedOwner: boolean;
  needsEmailVerification: boolean;
  accessDenied: boolean;
  authError: string | null;
  popupBlockedInIframe: boolean;
  clearAuthError: () => void;
  loginWithGoogle: () => Promise<boolean>;
  loginWithEmail: (email: string, password: string) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<boolean>;
  resendVerification: () => Promise<void>;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function resolveUserEmail(firebaseUser: User | null): string {
  if (!firebaseUser) return '';
  return (
    firebaseUser.email ||
    firebaseUser.providerData.find((p) => Boolean(p?.email))?.email ||
    ''
  )
    .trim()
    .toLowerCase();
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [popupBlockedInIframe, setPopupBlockedInIframe] = useState(false);

  // Track in-flight verification promise per UID so callers can await it cleanly
  const verifyingRef = useRef<{ uid: string; promise: Promise<void> } | null>(null);

  const verifyAdminStatus = async (firebaseUser: User | null, forceTokenRefresh = false) => {
    if (!firebaseUser) {
      verifyingRef.current = null;
      setIsAdmin(false);
      setNeedsEmailVerification(false);
      setAccessDenied(false);
      setAuthReady(true);
      return;
    }

    const resolvedEmail = resolveUserEmail(firebaseUser);
    const isBootstrap = resolvedEmail === BOOTSTRAP_ADMIN_EMAIL;

    let isTokenVerified = firebaseUser.emailVerified;
    try {
      const tokenResult = await firebaseUser.getIdTokenResult(forceTokenRefresh);
      isTokenVerified =
        firebaseUser.emailVerified ||
        tokenResult.claims?.email_verified === true ||
        tokenResult.signInProvider === 'google.com';
    } catch (tokenErr) {
      console.warn('Token verification notice:', tokenErr);
    }

    if (!isTokenVerified) {
      setIsAdmin(false);
      setNeedsEmailVerification(true);
      setAccessDenied(false);
      setAuthReady(true);
      return;
    }

    setNeedsEmailVerification(false);

    // Instant non-blocking unlock for verified owner email
    if (isBootstrap) {
      setIsAdmin(true);
      setAccessDenied(false);
      setAuthReady(true);
      void (async () => {
        try {
          await firebaseUser.getIdToken();
          const adminRef = doc(db, 'admins', firebaseUser.uid);
          const adminSnap = await getDoc(adminRef);
          if (!adminSnap.exists()) {
            await setDoc(adminRef, {
              uid: firebaseUser.uid,
              email: resolvedEmail,
              name: (firebaseUser.displayName || 'Zohair Studio Admin').slice(0, 100),
              role: 'super_admin',
              createdAt: serverTimestamp(),
            });
          }
        } catch (seedErr) {
          console.warn('Admin profile registration notice:', seedErr);
        }
      })();
      return;
    }

    if (verifyingRef.current?.uid === firebaseUser.uid) {
      await verifyingRef.current.promise;
      return;
    }

    const run = (async () => {
      try {
        await firebaseUser.getIdToken();
        const adminRef = doc(db, 'admins', firebaseUser.uid);
        const adminSnap = await Promise.race([
          getDoc(adminRef),
          new Promise<never>((_, reject) =>
            window.setTimeout(() => reject(new Error('Admin verification timed out')), 6000)
          ),
        ]);

        if (adminSnap.exists()) {
          setIsAdmin(true);
          setAccessDenied(false);
        } else {
          setIsAdmin(false);
          setAccessDenied(true);
        }
      } catch (err) {
        console.error('Admin verification check failed:', err);
        setIsAdmin(false);
        setAccessDenied(true);
      } finally {
        if (verifyingRef.current?.uid === firebaseUser.uid) {
          verifyingRef.current = null;
        }
        setAuthReady(true);
      }
    })();

    verifyingRef.current = { uid: firebaseUser.uid, promise: run };
    await run;
  };

  useEffect(() => {
    void getRedirectResult(auth)
      .then((res) => {
        if (res?.user) {
          void verifyAdminStatus(res.user, true);
        }
      })
      .catch((err) => {
        console.warn('Redirect sign-in notice:', err);
      });

    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      void verifyAdminStatus(firebaseUser);
    });
    return () => unsub();
  }, []);

  const mapFirebaseAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code || '';
    if (code === 'auth/popup-closed-by-user') {
      return 'Google sign-in window closed before finishing. Please try again or open Admin Login in a new tab.';
    }
    if (code === 'auth/popup-blocked') {
      return 'Your browser blocked the Google sign-in popup. Allow popups or use "Open Admin Login in New Tab" below.';
    }
    if (code === 'auth/cancelled-popup-request') {
      return 'Sign-in request was cancelled. Please click Continue with Google once.';
    }
    if (code === 'auth/unauthorized-domain') {
      return `This domain (${window.location.hostname}) is not authorized in Firebase Authentication → Settings → Authorized domains.`;
    }
    if (code === 'auth/operation-not-allowed') {
      return 'This sign-in method is not enabled in Firebase Console. Use Continue with Google instead.';
    }
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      return 'Invalid admin email or password. Use Continue with Google instead.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many failed login attempts. Please wait a moment and try again.';
    }
    return err instanceof Error ? err.message : 'Authentication failed.';
  };

  const loginWithGoogle = async (): Promise<boolean> => {
    setAuthError(null);
    setPopupBlockedInIframe(false);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });

    try {
      const cred = await signInWithPopup(auth, provider);
      await verifyAdminStatus(cred.user, true);
      if (resolveUserEmail(cred.user) === BOOTSTRAP_ADMIN_EMAIL) {
        void logActivity('Admin Signed In (Google)', 'Auth', cred.user.email || 'Admin');
      }
      return true;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      const inIframe = typeof window !== 'undefined' && window.self !== window.top;

      if (
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') &&
        !inIframe
      ) {
        try {
          await signInWithRedirect(auth, provider);
          return true;
        } catch (redirErr) {
          setAuthError(mapFirebaseAuthError(redirErr));
          return false;
        }
      }

      if (
        inIframe &&
        (code === 'auth/popup-blocked' ||
          code === 'auth/popup-closed-by-user' ||
          code === 'auth/internal-error')
      ) {
        setPopupBlockedInIframe(true);
      }

      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  };

  const loginWithEmail = async (email: string, password: string): Promise<boolean> => {
    setAuthError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await verifyAdminStatus(cred.user, true);
      if (cred.user.emailVerified) {
        void logActivity('Admin Signed In (Email)', 'Auth', cred.user.email || 'Admin');
      }
      return true;
    } catch (err: unknown) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  };

  const sendPasswordReset = async (email: string): Promise<boolean> => {
    setAuthError(null);
    const trimmed = email.trim();
    if (!trimmed) {
      setAuthError('Enter your admin email address first.');
      return false;
    }
    try {
      await sendPasswordResetEmail(auth, trimmed);
      return true;
    } catch (err: unknown) {
      setAuthError(mapFirebaseAuthError(err));
      return false;
    }
  };

  const resendVerification = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Could not send verification email.'
      );
    }
  };

  const refreshSession = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setUser(auth.currentUser);
    await verifyAdminStatus(auth.currentUser, true);
  };

  const logout = async () => {
    if (isAdmin && auth.currentUser) {
      try {
        await logActivity('Admin Signed Out', 'Auth', auth.currentUser.email || 'Admin');
      } catch {
        // ignore log errors on sign out
      }
    }
    await signOut(auth);
    verifyingRef.current = null;
    setIsAdmin(false);
    setAccessDenied(false);
    setNeedsEmailVerification(false);
    setPopupBlockedInIframe(false);
  };

  const isBootstrappedOwner =
    Boolean(user) &&
    isAdmin &&
    resolveUserEmail(user) === BOOTSTRAP_ADMIN_EMAIL;

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        isBootstrappedOwner,
        needsEmailVerification,
        accessDenied,
        authError,
        popupBlockedInIframe,
        clearAuthError: () => {
          setAuthError(null);
          setPopupBlockedInIframe(false);
        },
        loginWithGoogle,
        loginWithEmail,
        sendPasswordReset,
        resendVerification,
        refreshSession,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
