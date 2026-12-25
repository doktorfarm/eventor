import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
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
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  createPasswordAccount,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogleSSO,
  signInWithPassword,
  signOutUniversity,
} from '../lib/firebase';
import { isAllowedEmail } from '../lib/gumedEmail';
import { newCircleRole, newStnRequest } from '../lib/firestoreService';
import { mayAssignStnRole } from '../lib/stnMembers';
import type { PushNotification, Registration, StnMember, StnRole, UserPrivatePII, UserProfile } from '../types';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  profile: UserProfile | null;
  privatePii: UserPrivatePII | null;
  /** Sees and manages everything: a chief admin or an STN member. */
  isAdmin: boolean;
  /** Also gives out admin rights and edits the STN member list. */
  isChiefAdmin: boolean;
  /** The person's function in STN, or null when they are not on its list. */
  stnRole: StnRole | null;
  /** Whether this person may give or take away a function in STN. */
  canAssignStnRole: (role: StnRole) => boolean;
  /** Whether this person may approve or close a circle that belongs to this owner. */
  canApproveCircle: (ownerId: string) => boolean;
  /** Whether this person may approve or reject something this owner submitted. */
  canDecideFor: (ownerId: string) => boolean;
  notifications: PushNotification[];
  unreadCount: number;
  /** Signs in with a GUMed address and the password set in this app. */
  login: (email: string, password: string) => Promise<void>;
  /** The app owner's Google account. Other addresses outside GUMed are signed out again. */
  loginWithGoogle: () => Promise<void>;
  /** Creates the sign-in and sends an e-mail with a link that confirms the address. */
  createAccount: (email: string, password: string) => Promise<void>;
  /** Signed in, but the link from the e-mail was not opened yet, so there is no access to data. */
  needsConfirmation: boolean;
  /** Looks again whether the address is confirmed; true when it is. */
  checkConfirmation: () => Promise<boolean>;
  /** Signed in, but the registration form was not sent yet. */
  needsRegistration: boolean;
  /** Saves the registration form of the signed-in person. */
  register: (data: Registration) => Promise<void>;
  /** The last form that was not saved, so nothing has to be typed twice. */
  registrationDraft: Registration | null;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
}

const newPii = (user: User, consent: boolean) => ({
  uid: user.uid,
  email: (user.email || 'student@uczelnia.edu.pl').slice(0, 180),
  // RODO: consent must be given by the person, never ticked in advance.
  rodoConsentProcessing: consent,
  rodoConsentNotifications: false,
  rodoConsentAnalytics: false,
  pushEnabled: false,
  preferredLanguage: 'pl',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privatePii, setPrivatePii] = useState<UserPrivatePII | null>(null);
  const [isChiefAdmin, setIsChiefAdmin] = useState(false);
  const [stnEntry, setStnEntry] = useState<StnMember | null>(null);
  const [needsRegistration, setNeedsRegistration] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const draftRef = useRef<Registration | null>(null);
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
    setIsChiefAdmin(adminFlag);

    let entry: StnMember | null = null;
    if (firebaseUser.email && firebaseUser.emailVerified) {
      const memberRef = doc(db, 'stnMembers', firebaseUser.email.toLowerCase());
      try {
        const member = await getDoc(memberRef);
        entry = member.exists() ? (member.data() as StnMember) : null;
        // Links the account to the list entry. Admin rights do not depend on it.
        if (entry && entry.uid !== uid) await updateDoc(memberRef, { uid });
      } catch (err) {
        console.warn('STN member list:', err);
      }
    }
    setStnEntry(entry);

    const profileRef = doc(db, 'users', uid);
    try {
      const profileSnap = await getDoc(profileRef);
      if (!profileSnap.exists()) {
        // Stays on until the account is saved, so a failed save returns to the form.
        setNeedsRegistration(true);
        const draft = draftRef.current;
        if (!draft) {
          // First sign-in without the form: ask for it instead of inventing a profile.
          setProfile(null);
          setPrivatePii(null);
          return;
        }
        const { circleRole, stnRole: askedStnRole, ...details } = draft;
        const batch = writeBatch(db);
        batch.set(profileRef, {
          ...details,
          uid,
          role: adminFlag ? 'admin' : draft.userFunction === 'supervisor' ? 'researcher' : 'student',
          xp: 120,
          level: 1,
          badgesCount: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        // The form cannot be sent without this consent; the others stay off.
        batch.set(doc(db, 'users', uid, 'private', 'pii'), newPii(firebaseUser, true));
        if (circleRole) {
          batch.set(
            doc(db, 'circleRoles', uid),
            newCircleRole(uid, { userName: draft.displayName, faculty: draft.faculty, circleName: draft.circleName, role: circleRole })
          );
        }
        if (askedStnRole && firebaseUser.email && !entry) {
          batch.set(
            doc(db, 'stnRequests', uid),
            newStnRequest(uid, { userName: draft.displayName, email: firebaseUser.email, faculty: draft.faculty, role: askedStnRole })
          );
        }
        await batch.commit();
      }
      draftRef.current = null;
      setNeedsRegistration(false);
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
        await setDoc(piiRef, newPii(firebaseUser, false));
      }
      const updatedPiiSnap = await getDoc(piiRef);
      if (updatedPiiSnap.exists()) {
        setPrivatePii(updatedPiiSnap.data() as UserPrivatePII);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/pii`);
    }
  };

  const openAccount = async (firebaseUser: User) => {
    if (!firebaseUser.emailVerified) {
      setNeedsConfirmation(true);
      return;
    }
    // The link may have been opened after this token was issued; the rules read the token.
    const { claims } = await firebaseUser.getIdTokenResult();
    if (claims.email_verified !== true) await firebaseUser.getIdToken(true);
    setNeedsConfirmation(false);
    await ensureUserDocuments(firebaseUser);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser && !isAllowedEmail(firebaseUser.email)) {
        void signOutUniversity();
        return;
      }
      setUser(firebaseUser);
      if (firebaseUser) {
        // A new person signs in: hide the previous one until the data is ready.
        setAuthReady(false);
        void openAccount(firebaseUser).finally(() => setAuthReady(true));
      } else {
        setProfile(null);
        setPrivatePii(null);
        setNeedsRegistration(false);
        setNeedsConfirmation(false);
        setIsChiefAdmin(false);
        setStnEntry(null);
        setNotifications([]);
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // Real-time push notification stream (bounded with limit, gated on authReady & uid)
  const uid = user?.uid;
  useEffect(() => {
    if (!authReady || !uid || needsConfirmation) return;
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
  }, [authReady, uid, needsConfirmation]);

  const refreshProfile = async () => {
    if (!user) return;
    await ensureUserDocuments(user);
  };

  const login = async (email: string, password: string) => {
    draftRef.current = null;
    await signInWithPassword(email, password);
  };

  const loginWithGoogle = async () => {
    draftRef.current = null;
    const { user: signedIn } = await signInWithGoogleSSO();
    if (!isAllowedEmail(signedIn.email)) throw Object.assign(new Error('Not a GUMed address'), { code: 'app/not-gumed' });
  };

  const createAccount = async (email: string, password: string) => {
    draftRef.current = null;
    await createPasswordAccount(email, password);
  };

  const checkConfirmation = async () => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    if (!current.emailVerified) return false;
    await openAccount(current);
    return true;
  };

  const register = async (data: Registration) => {
    if (!user) return;
    draftRef.current = data;
    await ensureUserDocuments(user);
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

  const isStnMember = stnEntry !== null;
  const stnRole = stnEntry ? stnEntry.role ?? 'member' : null;
  const isAdmin = isChiefAdmin || isStnMember;
  const canAssignStnRole = (role: StnRole) => mayAssignStnRole(stnRole, isChiefAdmin, role);
  const canApproveCircle = (ownerId: string) =>
    isChiefAdmin || stnRole === 'chair' || stnRole === 'deputy' || (stnEntry?.approvesCircles === true && ownerId !== uid);
  const canDecideFor = (ownerId: string) => isChiefAdmin || (isStnMember && ownerId !== uid);
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        profile,
        privatePii,
        isAdmin,
        isChiefAdmin,
        stnRole,
        canAssignStnRole,
        canApproveCircle,
        canDecideFor,
        notifications,
        unreadCount,
        login,
        loginWithGoogle,
        createAccount,
        needsConfirmation,
        checkConfirmation,
        needsRegistration,
        register,
        registrationDraft: draftRef.current,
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
