import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { auth } from '../config/firebase';
import { apiRequest } from '../services/apiClient';

const ALLOWED_ROLES = new Set(['admin', 'teacher']);

const AuthContext = createContext(null);

function getFriendlyAuthError(err) {
  switch (err?.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Invalid email or password.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact the school administrator.';
    case 'auth/too-many-requests':
      return 'Too many failed login attempts. Please try again later.';
    case 'auth/network-request-failed':
      return 'Network error while signing in. Please check your internet connection.';
    default:
      return err?.message || 'Unable to sign in. Please try again.';
  }
}

export function AuthProvider({ children }) {
  const [firebaseUser, setFirebaseUser] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const requestIdRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const verifyWithBackend = useCallback(async (fbUser) => {
    const requestId = ++requestIdRef.current;

    if (!fbUser) {
      if (isMountedRef.current) {
        setFirebaseUser(null);
        setUser(null);
        setLoading(false);
      }
      return null;
    }

    if (isMountedRef.current) {
      setFirebaseUser(fbUser);
      setLoading(true);
      setError(null);
    }

    try {
      // Ensure token is available before requesting /auth/me
      await fbUser.getIdToken();
      const response = await apiRequest('/auth/me');

      if (!isMountedRef.current || requestId !== requestIdRef.current) {
        return null;
      }

      const verifiedUser = response?.user;
      if (!verifiedUser || !ALLOWED_ROLES.has(verifiedUser.role)) {
        await signOut(auth);
        if (isMountedRef.current && requestId === requestIdRef.current) {
          setFirebaseUser(null);
          setUser(null);
          setError('Account does not have a valid role. Please contact the administrator.');
        }
        return null;
      }

      setUser(verifiedUser);
      setError(null);
      return verifiedUser;
    } catch (err) {
      if (!isMountedRef.current || requestId !== requestIdRef.current) {
        return null;
      }

      if (err?.status === 401) {
        await signOut(auth);
        if (isMountedRef.current && requestId === requestIdRef.current) {
          setFirebaseUser(null);
          setUser(null);
          setError('Your session has expired. Please sign in again.');
        }
        return null;
      }

      if (err?.status === 403) {
        await signOut(auth);
        if (isMountedRef.current && requestId === requestIdRef.current) {
          setFirebaseUser(null);
          setUser(null);
          setError(
            err.message ||
              'Access denied. Your account may be inactive or unauthorized.'
          );
        }
        return null;
      }

      // Network or 5xx server error: preserve Firebase session for retry
      setUser(null);
      setError(
        'Unable to verify your account with the server. Please try again.'
      );
      return null;
    } finally {
      if (isMountedRef.current && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      verifyWithBackend(fbUser);
    });
    return () => unsubscribe();
  }, [verifyWithBackend]);

  const login = useCallback(async (email, password) => {
    setError(null);
    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );
      return credential.user;
    } catch (err) {
      const message = getFriendlyAuthError(err);
      if (isMountedRef.current) {
        setError(message);
      }
      throw new Error(message);
    }
  }, []);

  const logout = useCallback(async () => {
    requestIdRef.current += 1;
    await signOut(auth);
    if (isMountedRef.current) {
      setFirebaseUser(null);
      setUser(null);
      setError(null);
      setLoading(false);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    return verifyWithBackend(auth.currentUser);
  }, [verifyWithBackend]);

  const value = {
    firebaseUser,
    user,
    loading,
    error,
    login,
    logout,
    refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return context;
}
