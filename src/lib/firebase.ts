import { initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { getLang } from './i18n';

export { BOOTSTRAP_ADMIN_EMAIL } from './gumedEmail';

const app = initializeApp(firebaseConfig);

let dbInstance: Firestore;
try {
  dbInstance = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = dbInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Local testing only: `VITE_FIREBASE_EMULATORS=1 npm run dev`. Never in a build.
const useEmulators = import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATORS === '1';
if (useEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8085);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function signInWithGoogleSSO() {
  if (useEmulators) {
    // The auth emulator accepts an unsigned identity in place of Google's popup.
    const email = localStorage.getItem('emulator_email') || 'student@example.com';
    const identity = { sub: email, email, email_verified: true, name: email.split('@')[0] };
    return signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify(identity)));
  }
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithPassword(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

/** The link in the e-mail proves that the address belongs to the person. It leads back to the open page. */
export async function sendConfirmation() {
  if (!auth.currentUser) return;
  auth.languageCode = getLang();
  await sendEmailVerification(auth.currentUser, { url: window.location.href });
}

export async function createPasswordAccount(email: string, password: string) {
  await createUserWithEmailAndPassword(auth, email, password);
  // The account exists by now. If the e-mail fails, the next screen can send it again.
  await sendConfirmation().catch((err) => console.warn('Confirmation e-mail:', err));
}

export async function sendPasswordReset(email: string) {
  auth.languageCode = getLang();
  await sendPasswordResetEmail(auth, email, { url: `${window.location.origin}${window.location.pathname}#/logowanie` });
}

export async function signOutUniversity() {
  return signOut(auth);
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
