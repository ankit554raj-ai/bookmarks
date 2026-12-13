import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { GOOGLE_DRIVE_FILE_SCOPE } from '@bookmarks/shared';
import { auth } from './client';

// Strictly in-memory Drive OAuth access token (never written to localStorage, chrome.storage, or Firestore)
let driveAccessToken: string | null = null;
let driveTokenExpiresAtMs = 0;

const DRIVE_TOKEN_TTL_MS = 50 * 60 * 1000; // 50 minutes safe window for ~1h OAuth access tokens

export function subscribeToAuthState(
  callback: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      driveAccessToken = null;
      driveTokenExpiresAtMs = 0;
    }
    callback(user);
  });
}

/**
 * Standard Google Sign-In WITHOUT requesting Google Drive scope.
 * Drive permission is requested separately only when the user enables or runs a backup.
 */
export async function signInWithGoogleWeb(selectAccount = true): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.addScope('profile');
  provider.addScope('email');
  if (selectAccount) {
    provider.setCustomParameters({ prompt: 'select_account' });
  }
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutWeb(): Promise<void> {
  driveAccessToken = null;
  driveTokenExpiresAtMs = 0;
  await signOut(auth);
}

/**
 * Separate incremental authorization for Google Drive backup/restore (`drive.file` only).
 * Stores the short-lived access token strictly in memory.
 */
export async function requestDriveAccessToken(): Promise<string> {
  const driveProvider = new GoogleAuthProvider();
  driveProvider.addScope(GOOGLE_DRIVE_FILE_SCOPE);
  const currentUser = auth.currentUser;
  driveProvider.setCustomParameters({
    prompt: 'consent',
    ...(currentUser?.email ? { login_hint: currentUser.email } : {}),
  });

  const result = currentUser
    ? await reauthenticateWithPopup(currentUser, driveProvider)
    : await signInWithPopup(auth, driveProvider);

  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken;
  if (!token) {
    throw new Error('Google Drive authorization succeeded but no access token was returned.');
  }

  driveAccessToken = token;
  driveTokenExpiresAtMs = Date.now() + DRIVE_TOKEN_TTL_MS;
  return token;
}

export function getInMemoryDriveToken(): string | null {
  if (!driveAccessToken) return null;
  if (Date.now() >= driveTokenExpiresAtMs) {
    driveAccessToken = null;
    driveTokenExpiresAtMs = 0;
    return null;
  }
  return driveAccessToken;
}

export function clearInMemoryDriveToken(): void {
  driveAccessToken = null;
  driveTokenExpiresAtMs = 0;
}

export function getDriveTokenExpiryMs(): number {
  return driveTokenExpiresAtMs;
}
