import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  type Auth,
} from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL, type FirebaseStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyA21n95HUv--WDQb6uNH5biuV_iobFj17o',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'luck-business-shop.firebaseapp.com',
  databaseURL:
    import.meta.env.VITE_FIREBASE_DATABASE_URL ||
    'https://luck-business-shop-default-rtdb.firebaseio.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'luck-business-shop',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'luck-business-shop.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '54787800493',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:54787800493:web:e8d0d69326701270b17524',
};

export const ADMIN_UID =
  import.meta.env.VITE_ADMIN_UID || 'oDePkDBIg5SpVeR4NeHixjEQkLP2';

export const isFirebaseClientConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.apiKey.trim().length > 10
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let rtdb: Database | null = null;
let storage: FirebaseStorage | null = null;

if (isFirebaseClientConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  auth = getAuth(app);
  rtdb = getDatabase(app);
  storage = getStorage(app);
  storage.maxUploadRetryTime = 3000;
  storage.maxOperationRetryTime = 3000;
}

export async function signInAdminWithFirebase(email: string, password: string) {
  if (!auth) {
    throw new Error('Firebase Web API key is not configured in environment variables.');
  }
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  if (credential.user.uid !== ADMIN_UID) {
    await signOut(auth);
    throw new Error('Access denied: This account is not authorized as store administrator.');
  }
  const idToken = await credential.user.getIdToken();
  return { user: credential.user, idToken };
}

export async function resetAdminPassword(email: string) {
  if (!auth) {
    throw new Error('Firebase Web API key is not configured in environment variables.');
  }
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutAdminFirebase() {
  if (auth) {
    await signOut(auth);
  }
}

export async function getFreshAdminFirebaseToken(): Promise<string | null> {
  if (!auth) return null;
  try {
    await auth.authStateReady();
    if (!auth.currentUser || auth.currentUser.uid !== ADMIN_UID) return null;
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}

export async function uploadProductImageToFirebaseStorage(file: File, folder = 'public/products') {
  if (!storage) {
    return null;
  }
  const activeStorage = storage;
  const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '') || 'image.jpg'}`;
  const targetRef = storageRef(activeStorage, `${folder}/${safeName}`);
  const uploadTask = (async () => {
    await uploadBytes(targetRef, file, { contentType: file.type || 'image/jpeg' });
    return getDownloadURL(targetRef);
  })();
  const timeoutTask = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000));
  return Promise.race([uploadTask, timeoutTask]);
}

export { app, auth, rtdb, storage, firebaseConfig };
