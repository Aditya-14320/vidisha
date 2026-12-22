import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User as FirebaseUser
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured, db } from '../lib/firebase';
import { doc, getDoc } from 'firebase/firestore';
import { AdminRole } from '../types';

export interface AdminUser {
  uid: string;
  email: string;
  role: AdminRole;
  name?: string;
  isActive?: boolean;
}

interface AuthContextType {
  currentUser: AdminUser | null;
  loading: boolean;
  /** True for both Main Admin and active Staff Admin (grants access to /admin shell) */
  isAdmin: boolean;
  /** True strictly for Main Admin (Owner) */
  isMainAdmin: boolean;
  /** True strictly for active Staff Admin (Business Entry Operator) */
  isStaffAdmin: boolean;
  loginWithEmail: (email: string, pass: string) => Promise<{ success: boolean; role?: AdminRole; error?: string }>;
  loginWithGoogle: () => Promise<{ success: boolean; role?: AdminRole; error?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  currentUser: null,
  loading: true,
  isAdmin: false,
  isMainAdmin: false,
  isStaffAdmin: false,
  loginWithEmail: async () => ({ success: false }),
  loginWithGoogle: async () => ({ success: false }),
  logout: async () => {},
});

const LOCAL_ADMIN_KEY = 'vidisha_auth_session_v1';
const MAIN_ADMIN_ROLES = new Set(['main_admin', 'admin', 'superadmin']);

export function isMainAdminRole(role?: string | null): boolean {
  return Boolean(role && MAIN_ADMIN_ROLES.has(role));
}

export function resolveAdminRoleFromAuth(
  claims: Record<string, any> | null | undefined,
  adminDocData: Record<string, any> | null | undefined
): { authorized: boolean; role: AdminRole | null; name?: string } {
  const tokenClaims = claims || {};
  const docData = adminDocData || null;

  // Check if explicitly deactivated in Firestore first — takes immediate effect even with cached token
  if (docData && docData.isActive === false) {
    return { authorized: false, role: null };
  }

  // Main Admin check (preserves legacy token.admin == true and adminUsers role 'admin'/'superadmin'/'main_admin')
  const claimIsMainAdmin =
    tokenClaims.role === 'main_admin' ||
    tokenClaims.role === 'superadmin' ||
    (tokenClaims.admin === true && tokenClaims.role !== 'staff' && tokenClaims.role !== 'disabled');

  const docIsMainAdmin =
    docData !== null &&
    isMainAdminRole(docData.role) &&
    docData.isActive !== false;

  if (claimIsMainAdmin || docIsMainAdmin) {
    return {
      authorized: true,
      role: docData?.role === 'superadmin' ? 'superadmin' : 'main_admin',
      name: docData?.name,
    };
  }

  // Active Staff Admin check
  const docIsActiveStaff =
    docData !== null &&
    docData.role === 'staff' &&
    docData.isActive === true;

  const claimIsStaff =
    tokenClaims.role === 'staff' &&
    tokenClaims.staff === true &&
    (!docData || docData.isActive === true);

  if (docIsActiveStaff || claimIsStaff) {
    return {
      authorized: true,
      role: 'staff',
      name: docData?.name,
    };
  }

  return { authorized: false, role: null };
}

async function resolveFirebaseAdminUser(
  fbUser: FirebaseUser,
  forceRefreshToken = false
): Promise<{ user: AdminUser | null; error?: string }> {
  let claims: Record<string, any> = {};
  try {
    const tokenResult = await fbUser.getIdTokenResult(forceRefreshToken);
    claims = tokenResult.claims || {};
  } catch (err) {
    console.warn('Could not read ID token claims:', err);
  }

  let docData: Record<string, any> | null = null;
  if (db) {
    try {
      const adminDoc = await getDoc(doc(db, 'adminUsers', fbUser.uid));
      if (adminDoc.exists()) {
        docData = adminDoc.data();
      }
    } catch (err: any) {
      if (err?.code !== 'permission-denied') {
        console.info('Firestore admin check status:', err?.message);
      }
    }
  }

  const resolved = resolveAdminRoleFromAuth(claims, docData);
  if (!resolved.authorized || !resolved.role) {
    if (docData && docData.isActive === false) {
      return {
        user: null,
        error: 'Access denied: Your Staff Admin account has been deactivated by the owner.',
      };
    }
    return {
      user: null,
      error: 'Access denied: Account does not have authorized admin privileges.',
    };
  }

  return {
    user: {
      uid: fbUser.uid,
      email: fbUser.email || docData?.email || '',
      role: resolved.role,
      name:
        resolved.name ||
        fbUser.displayName ||
        (resolved.role === 'staff' ? 'Staff Admin' : 'Main Admin'),
      isActive: true,
    },
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isFirebaseConfigured && auth) {
      const unsubscribe = onAuthStateChanged(auth, async (fbUser: FirebaseUser | null) => {
        if (fbUser && fbUser.email) {
          const { user } = await resolveFirebaseAdminUser(fbUser, false);
          setCurrentUser(user);
        } else {
          setCurrentUser(null);
        }
        setLoading(false);
      });
      return () => unsubscribe();
    } else {
      const savedSession = localStorage.getItem(LOCAL_ADMIN_KEY);
      if (savedSession) {
        try {
          const parsed = JSON.parse(savedSession);
          if (
            parsed &&
            parsed.user &&
            (isMainAdminRole(parsed.role) || parsed.role === 'staff') &&
            parsed.expiry > Date.now()
          ) {
            setCurrentUser(parsed.user);
          } else {
            localStorage.removeItem(LOCAL_ADMIN_KEY);
          }
        } catch {
          localStorage.removeItem(LOCAL_ADMIN_KEY);
        }
      }
      setLoading(false);
    }
  }, []);

  const loginWithEmail = async (email: string, pass: string) => {
    if (isFirebaseConfigured && auth) {
      try {
        const cred = await signInWithEmailAndPassword(auth, email, pass);
        const { user, error } = await resolveFirebaseAdminUser(cred.user, true);
        if (!user) {
          await signOut(auth);
          return { success: false, error: error || 'Access denied: Unauthorized account.' };
        }
        setCurrentUser(user);
        return { success: true, role: user.role };
      } catch (err: any) {
        const msg =
          err?.code === 'auth/user-disabled'
            ? 'This account has been deactivated by the Main Admin.'
            : err?.code === 'auth/invalid-credential'
            ? 'Invalid email or password.'
            : err?.message || 'Authentication failed';
        return { success: false, error: msg };
      }
    } else {
      return { success: false, error: 'Firebase is not yet configured.' };
    }
  };

  const loginWithGoogle = async () => {
    if (isFirebaseConfigured && auth) {
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        const { user, error } = await resolveFirebaseAdminUser(cred.user, true);
        if (!user) {
          await signOut(auth);
          return { success: false, error: error || 'Access denied: Google account is not authorized.' };
        }
        setCurrentUser(user);
        return { success: true, role: user.role };
      } catch (err: any) {
        return { success: false, error: err?.message || 'Google Sign-in failed' };
      }
    } else {
      return { success: false, error: 'Firebase is not yet configured.' };
    }
  };

  const logout = async () => {
    if (isFirebaseConfigured && auth) {
      await signOut(auth);
    }
    localStorage.removeItem(LOCAL_ADMIN_KEY);
    setCurrentUser(null);
  };

  const mainAdmin = isMainAdminRole(currentUser?.role);
  const staffAdmin = currentUser?.role === 'staff';

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        loading,
        isAdmin: mainAdmin || staffAdmin,
        isMainAdmin: mainAdmin,
        isStaffAdmin: staffAdmin,
        loginWithEmail,
        loginWithGoogle,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
