# Chrome Extension Setup (Manifest V3)

## Features
- **Popup (`popup.html`)**: Auto-captures active tab title, URL, and favicon; warns on duplicate URLs; assigns category, tags, notes, favorite, and pin.
- **Side Panel (`sidepanel.html`)**: Searchable bookmark manager synced live with Cloud Firestore (or local `chrome.storage.local` in Guest Mode).
- **Context Menu**: Right-click any page or link and choose **Save to BOOKMARKS**.

## Minimum Permissions
`storage`, `activeTab`, `contextMenus`, `sidePanel`, `identity`.

## Build & Load in Developer Mode
1. Build the extension bundle:
   ```bash
   npm run build:extension
   ```
2. Open Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `dist-extension/` folder.
5. Copy the generated Extension ID and add `https://<extension-id>.chromiumapp.org/` to **Authorized redirect URIs** on your **Web application** OAuth 2.0 Client ID in Google Cloud Console (`gen-lang-client-0965810180`) so `chrome.identity.launchWebAuthFlow` sign-in works.
