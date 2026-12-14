# Google OAuth & Cloud Console Setup

BOOKMARKS separates account authentication from Google Drive backup authorization:
- **Account Sign-In**: Requests only `profile` and `email`.
- **Google Drive Backup**: Requests `https://www.googleapis.com/auth/drive.file` incrementally only when the user authorizes backup or restore.

## Google Cloud Console Checklist
1. Open **Google Cloud Console** -> **APIs & Services** -> **Library** and enable **Google Drive API**.
2. Configure the **OAuth consent screen**:
   - Add scope `https://www.googleapis.com/auth/drive.file`.
   - Add test users while in Testing status, or complete verification before public launch.
3. Configure **Web OAuth 2.0 Client ID**:
   - Add your production website origin (`https://bookmarks-two-iota.vercel.app`), Firebase Hosting origin (`https://gen-lang-client-0965810180.web.app`), and local dev origin (`http://localhost:3000`) to **Authorized JavaScript origins**.
4. Configure **Chrome Extension OAuth 2.0 Redirect URI** (for `apps/extension` using `chrome.identity.launchWebAuthFlow`):
   - In Google Cloud Console -> **APIs & Services** -> **Credentials**, use a **Web application** OAuth 2.0 Client ID (note: "Chrome Extension" type client IDs do not support `launchWebAuthFlow` redirect URIs).
   - Add the extension's Chromium redirect URL to **Authorized redirect URIs**:
     `https://<your-extension-id>.chromiumapp.org/`
   - Pass the Extension Client ID via `VITE_CHROME_OAUTH_CLIENT_ID` when building the extension if using a separate Web application OAuth client from `firebaseConfig.oAuthClientId`.

## Token Security Policy
- Short-lived browser access tokens are kept strictly in memory.
- Access tokens and refresh tokens are never persisted in `localStorage`, `chrome.storage.local`, or Firestore.
- No OAuth client secrets are stored in frontend or extension bundles.
