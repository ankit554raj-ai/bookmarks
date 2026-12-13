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
   - Add your production Firebase Hosting origin (`https://<project>.web.app`) and local dev origin (`http://localhost:3000`) to **Authorized JavaScript origins**.
4. Configure **Chrome Extension OAuth 2.0 Client ID** (for `apps/extension`):
   - Create an OAuth Client ID (Web application or Chrome Extension type) and add the extension's Chromium redirect URL:
     `https://<your-extension-id>.chromiumapp.org/`
   - Pass the Extension Client ID via `VITE_CHROME_OAUTH_CLIENT_ID` when building the extension if using a separate client from the web client.

## Token Security Policy
- Short-lived browser access tokens are kept strictly in memory.
- Access tokens and refresh tokens are never persisted in `localStorage`, `chrome.storage.local`, or Firestore.
- No OAuth client secrets are stored in frontend or extension bundles.
