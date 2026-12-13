import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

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

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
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
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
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

export function subscribeFirebaseAuth(cb: (state: { authReady: boolean; firebaseUser: FirebaseUser | null }) => void) {
  return onAuthStateChanged(auth, (fbUser) => {
    cb({ authReady: true, firebaseUser: fbUser });
  });
}

export async function signInWithGooglePopup(): Promise<FirebaseUser> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  if (auth.currentUser) {
    await firebaseSignOut(auth);
  }
}

export async function syncFirebaseUserData(opts: {
  displayName: string;
  avatarUrl?: string;
  roleName?: string;
  hasDiamondFrame?: boolean;
  emailConfirmed?: boolean;
}): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const uid = fbUser.uid;
  const safeDisplayName = (opts.displayName || fbUser.displayName || 'عضو خيمتنا').trim().slice(0, 80) || 'عضو خيمتنا';
  const safeAvatarUrl = (opts.avatarUrl || fbUser.photoURL || '').trim().slice(0, 512);
  const safeRoleName = (opts.roleName || 'عضو').trim().slice(0, 60) || 'عضو';
  const safeHasDiamondFrame = Boolean(opts.hasDiamondFrame);

  const publicPath = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: safeDisplayName,
        ...(safeAvatarUrl ? { avatarUrl: safeAvatarUrl } : {}),
        roleName: safeRoleName,
        hasDiamondFrame: safeHasDiamondFrame,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: safeDisplayName,
        ...(safeAvatarUrl ? { avatarUrl: safeAvatarUrl } : {}),
        roleName: safeRoleName,
        hasDiamondFrame: safeHasDiamondFrame,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  if (fbUser.email) {
    const privatePath = `users/${uid}/private/info`;
    try {
      const privRef = doc(db, 'users', uid, 'private', 'info');
      const privSnap = await getDoc(privRef);
      const safeEmail = fbUser.email.trim().slice(0, 160);
      if (!privSnap.exists()) {
        await setDoc(privRef, {
          uid,
          email: safeEmail,
          emailConfirmed: Boolean(opts.emailConfirmed ?? fbUser.emailVerified),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(privRef, {
          email: safeEmail,
          emailConfirmed: Boolean(opts.emailConfirmed ?? fbUser.emailVerified),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }
}

export async function syncFirebasePreferences(prefs: {
  themeKey: string;
  fontFamily?: string;
  fontSize?: 'sm' | 'md' | 'lg';
  fontColor?: string;
  soundEnabled: boolean;
}): Promise<void> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.emailVerified) return;

  const uid = fbUser.uid;
  const allowedThemes = ['obsidian-gold', 'emerald-oasis', 'royal-sapphire', 'desert-copper'];
  const themeKey = allowedThemes.includes(prefs.themeKey) ? prefs.themeKey : 'obsidian-gold';
  const fontFamily = (prefs.fontFamily || 'Cairo').slice(0, 60);
  const fontSize = prefs.fontSize && ['sm', 'md', 'lg'].includes(prefs.fontSize) ? prefs.fontSize : 'md';
  const fontColor = /^#[0-9a-fA-F]{3,8}$/.test(prefs.fontColor || '') ? prefs.fontColor : '#F5EFE6';

  const prefPath = `userPreferences/${uid}`;
  try {
    const ref = doc(db, 'userPreferences', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        themeKey,
        fontFamily,
        fontSize,
        fontColor,
        soundEnabled: Boolean(prefs.soundEnabled),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        themeKey,
        fontFamily,
        fontSize,
        fontColor,
        soundEnabled: Boolean(prefs.soundEnabled),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, prefPath);
  }
}
