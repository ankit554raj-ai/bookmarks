# Firebase Setup Guide

## Provisioned Configuration
BOOKMARKS reads its client Firebase configuration from `/firebase-applet-config.json` (project ID `gen-lang-client-0965810180` and Firestore database ID `ai-studio-bookmarks-51e9e100-2fc0-4f39-89e0-3bfc36104f13`).

## Firestore Collections
- `/users/{userId}` — User public summary (`uid`, `displayName`, `photoURL`, timestamps)
- `/users/{userId}/private/profile` — Isolated PII (`email`, `updatedAt`)
- `/users/{userId}/settings/preferences` — Theme, default view, and backup preferences
- `/users/{userId}/bookmarks/{bookmarkId}` — Bookmarks
- `/users/{userId}/categories/{categoryId}` — Categories
- `/users/{userId}/tags/{tagId}` — Tags
- `/users/{userId}/backupHistory/{backupId}` — Immutable backup execution logs

## Authentication Providers
1. Open the Firebase Console -> **Authentication** -> **Sign-in method**.
2. Ensure **Google** is enabled.
3. Add your web app hosting domain and local preview origins to **Authorized domains**.

## Security Rules
Firestore Security Rules live in `/firestore.rules` (mirrored at `/firebase/firestore.rules`) and are validated with `@firebase/eslint-plugin-security-rules` (`npm run lint:rules`).
