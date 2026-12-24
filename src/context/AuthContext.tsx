import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogleSSO,
  signOutUniversity,
} from '../lib/firebase';
import type { PushNotification, UserPrivatePII, UserProfile } from '../types';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  profile: UserProfile | null;
  privatePii: UserPrivatePII | null;
  isAdmin: boolean;
  notifications: PushNotification[];
  unreadCount: number;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privatePii, setPrivatePii] = useState<UserPrivatePII | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [notifications, setNotifications] = useState<PushNotification[]>([]);

  const ensureUserDocuments = async (firebaseUser: User) => {
    const uid = firebaseUser.uid;
    const isBootstrapAdmin =
      firebaseUser.email === BOOTSTRAP_ADMIN_EMAIL && firebaseUser.emailVerified;

    let adminFlag = isBootstrapAdmin;
    try {
      if (!adminFlag) {
        const adminDoc = await getDoc(doc(db, 'admins', uid));
        adminFlag = adminDoc.exists();
      }
    } catch {
      adminFlag = isBootstrapAdmin;
    }
    setIsAdmin(adminFlag);

    const profileRef = doc(db, 'users', uid);
    try {
      const profileSnap = await getDoc(profileRef);
      if (!profileSnap.exists()) {
        const defaultRole = adminFlag ? 'admin' : 'researcher';
        await setDoc(profileRef, {
          uid,
          displayName: (firebaseUser.displayName || 'Użytkownik Akademicki').slice(0, 100),
          academicTitle: adminFlag ? 'dr hab.' : 'mgr inż.',
          faculty: 'Wydział Elektroniki i Technik Informacyjnych',
          department: 'Katedra Systemów Inteligentnych',
          role: defaultRole,
          xp: 120,
          level: 1,
          badgesCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      const updatedProfileSnap = await getDoc(profileRef);
      if (updatedProfileSnap.exists()) {
        setProfile({
          id: updatedProfileSnap.id,
          ...(updatedProfileSnap.data() as Omit<UserProfile, 'id'>),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }

    const piiRef = doc(db, 'users', uid, 'private', 'pii');
    try {
      const piiSnap = await getDoc(piiRef);
      if (!piiSnap.exists()) {
        const generatedIndex = `USOS-${uid.slice(0, 6).toUpperCase()}`;
        await setDoc(piiRef, {
          uid,
          email: (firebaseUser.email || 'student@uczelnia.edu.pl').slice(0, 180),
          studentIndexNumber: `31${Math.abs(uid.charCodeAt(0) * 137) % 9000 + 1000}`,
          universitySystemId: generatedIndex,
          rodoConsentProcessing: true,
          rodoConsentNotifications: true,
          rodoConsentAnalytics: true,
          pushEnabled: false,
          preferredLanguage: 'pl',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      const updatedPiiSnap = await getDoc(piiRef);
      if (updatedPiiSnap.exists()) {
        setPrivatePii(updatedPiiSnap.data() as UserPrivatePII);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/pii`);
    }
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        void ensureUserDocuments(firebaseUser).finally(() => setAuthReady(true));
      } else {
        setProfile(null);
        setPrivatePii(null);
        setIsAdmin(false);
        setNotifications([]);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // Real-time push notification stream (bounded with limit, gated on authReady & uid)
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;
    const notifQuery = query(
      collection(db, 'notifications'),
      where('userId', '==', uid),
      limit(30)
    );
    const unsub = onSnapshot(
      notifQuery,
      (snapshot) => {
        const items = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<PushNotification, 'id'>) }))
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setNotifications(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'notifications');
      }
    );
    return unsub;
  }, [authReady, uid]);

  const refreshProfile = async () => {
    if (!user) return;
    await ensureUserDocuments(user);
  };

  const login = async () => {
    await signInWithGoogleSSO();
  };

  const logout = async () => {
    await signOutUniversity();
  };

  const markNotificationRead = async (id: string) => {
    const path = `notifications/${id}`;
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        profile,
        privatePii,
        isAdmin,
        notifications,
        unreadCount,
        login,
        logout,
        refreshProfile,
        markNotificationRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
