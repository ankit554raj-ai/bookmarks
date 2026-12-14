import { GoogleAuthProvider, User, signInWithCredential, signOut } from 'firebase/auth';
import { auth, firebaseConfig } from '@bookmarks/firebase';

const DASHBOARD_URL_STORAGE_KEY = 'bookmarks_dashboard_url';
const PRODUCTION_WEB_APP_URL = 'https://bookmarks-two-iota.vercel.app';

function getConfiguredDashboardUrl(): string {
  const envUrl = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_WEB_APP_URL;
  const candidate = (envUrl || PRODUCTION_WEB_APP_URL).trim().replace(/\/+$/, '');
  return candidate || PRODUCTION_WEB_APP_URL;
}

function isEphemeralPreviewUrl(url: string): boolean {
  return /^https:\/\/ais-(dev|pre)-[^/]+\.run\.app/i.test(url);
}

function generateRandomToken(byteLength = 16): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const bytes = new Uint8Array(byteLength);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export async function getDashboardUrl(): Promise<string> {
  if (typeof chrome !== 'undefined' && chrome.storage?.local) {
    const res = await chrome.storage.local.get(DASHBOARD_URL_STORAGE_KEY);
    const stored = res[DASHBOARD_URL_STORAGE_KEY];
    if (
      typeof stored === 'string' &&
      stored.startsWith('https://') &&
      !isEphemeralPreviewUrl(stored)
    ) {
      return stored.replace(/\/+$/, '');
    }
  }
  return getConfiguredDashboardUrl();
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
 * Authenticates directly with Google OAuth 2.0 and redirects back to https://<extension-id>.chromiumapp.org/
 * without navigating to the web app or requesting Google Drive permissions.
 */
export async function signInWithGoogleExtension(): Promise<User> {
  if (
    typeof chrome === 'undefined' ||
    !chrome.identity?.launchWebAuthFlow ||
    !chrome.identity?.getRedirectURL
  ) {
    throw new Error('Chrome Identity API is unavailable in this context.');
  }

  const clientId = (
    (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_CHROME_OAUTH_CLIENT_ID ||
    firebaseConfig.oAuthClientId ||
    ''
  ).trim();

  if (!clientId) {
    throw new Error(
      'Missing Google OAuth Client ID. Set VITE_CHROME_OAUTH_CLIENT_ID or firebaseConfig.oAuthClientId.'
    );
  }

  const redirectUri = chrome.identity.getRedirectURL();
  const nonce = generateRandomToken(16);
  const state = generateRandomToken(16);

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('response_type', 'id_token');
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('prompt', 'select_account');
  authUrl.searchParams.set('nonce', nonce);
  authUrl.searchParams.set('state', state);

  let responseUrl: string | undefined;
  try {
    responseUrl = await chrome.identity.launchWebAuthFlow({
      url: authUrl.toString(),
      interactive: true,
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    if (/cancelled|canceled|did not approve/i.test(rawMsg)) {
      throw new Error('Google sign-in was cancelled.');
    }
    throw new Error(
      `Google sign-in failed (${rawMsg}). Ensure redirect URI ${redirectUri} is added to Authorized redirect URIs for OAuth Client ${clientId} in Google Cloud Console.`
    );
  }

  if (!responseUrl) {
    throw new Error('Google sign-in was cancelled.');
  }

  const parsedResponse = new URL(responseUrl);
  const hashParams = new URLSearchParams(parsedResponse.hash.replace(/^#/, ''));
  const queryParams = parsedResponse.searchParams;

  const returnedState = hashParams.get('state') || queryParams.get('state');
  if (returnedState !== state) {
    throw new Error('OAuth state mismatch during Chrome Extension sign-in.');
  }

  const idToken = hashParams.get('id_token');
  if (!idToken) {
    const oauthErr =
      hashParams.get('error_description') ||
      hashParams.get('error') ||
      queryParams.get('error_description') ||
      queryParams.get('error');
    throw new Error(
      oauthErr
        ? `Google OAuth error (${oauthErr}). Verify redirect URI ${redirectUri} is allowlisted for OAuth Client ${clientId}.`
        : `Google OAuth did not return an ID token. Verify redirect URI ${redirectUri} is allowlisted in Google Cloud Console.`
    );
  }

  const credential = GoogleAuthProvider.credential(idToken);
  const result = await signInWithCredential(auth, credential);
  return result.user;
}

export async function signOutExtension(): Promise<void> {
  await signOut(auth);
}
