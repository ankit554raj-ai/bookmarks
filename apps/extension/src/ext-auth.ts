import { GoogleAuthProvider, User, signInWithCredential, signOut } from 'firebase/auth';
import { auth, firebaseConfig } from '@bookmarks/firebase';

const DASHBOARD_URL_STORAGE_KEY = 'bookmarks_dashboard_url';
const DEFAULT_DASHBOARD_URL = 'https://ais-pre-eisaeop5igvqxg3dhe77f3-1036411584250.asia-east1.run.app';

export async function getDashboardUrl(): Promise<string> {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    const res = await chrome.storage.local.get(DASHBOARD_URL_STORAGE_KEY);
    if (typeof res[DASHBOARD_URL_STORAGE_KEY] === 'string' && res[DASHBOARD_URL_STORAGE_KEY]) {
      return res[DASHBOARD_URL_STORAGE_KEY] as string;
    }
  }
  return DEFAULT_DASHBOARD_URL;
}

export async function openWebDashboard(): Promise<void> {
  const url = await getDashboardUrl();
  if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
    await chrome.tabs.create({ url });
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

/**
 * Manifest V3 Google Sign-In using chrome.identity.launchWebAuthFlow + Firebase signInWithCredential.
 * Requests only basic profile/email (never Google Drive) during sign-in.
 */
export async function signInWithGoogleExtension(): Promise<User> {
  if (typeof chrome === 'undefined' || !chrome.identity?.launchWebAuthFlow) {
    throw new Error('Chrome Identity API is unavailable in this context.');
  }

  const clientId =
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_CHROME_OAUTH_CLIENT_ID ||
    firebaseConfig.oAuthClientId;

  if (!clientId) {
    throw new Error('Missing Google OAuth Client ID for Chrome Extension sign-in.');
  }

  const redirectUri = chrome.identity.getRedirectURL();
  const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('response_type', 'id_token token');
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('prompt', 'select_account');
  authUrl.searchParams.set('nonce', nonce);

  const responseUrl = await chrome.identity.launchWebAuthFlow({
    url: authUrl.toString(),
    interactive: true,
  });

  if (!responseUrl) {
    throw new Error('Google sign-in was cancelled.');
  }

  const hash = new URL(responseUrl).hash.replace(/^#/, '');
  const params = new URLSearchParams(hash);
  const idToken = params.get('id_token');
  const accessToken = params.get('access_token');

  if (!idToken) {
    const oauthErr = params.get('error_description') || params.get('error');
    throw new Error(
      oauthErr ||
        `Google OAuth did not return an ID token. Verify redirect URI ${redirectUri} is allowlisted in Google Cloud Console.`
    );
  }

  const credential = GoogleAuthProvider.credential(idToken, accessToken || undefined);
  const result = await signInWithCredential(auth, credential);
  return result.user;
}

export async function signOutExtension(): Promise<void> {
  await signOut(auth);
}
