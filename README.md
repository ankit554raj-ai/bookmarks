# BOOKMARKS

**SAVE. ORGANIZE. FIND.**

A cross-platform bookmark management suite consisting of a responsive Web Dashboard (`apps/web`) and a Manifest V3 Chrome Extension (`apps/extension`), backed by shared TypeScript packages (`packages/*`), Firebase Authentication, Cloud Firestore, Guest Mode local storage, and Google Drive backups.

## Monorepo Structure
- `apps/web` — React + TypeScript + Vite + Tailwind CSS dashboard (12 workspace views, Light/Dark mode, Guest Mode via IndexedDB, JSON/HTML/CSV import & export, Drive backup/restore)
- `apps/extension` — Manifest V3 Chrome Extension (Popup, Side Panel, `"Save to BOOKMARKS"` context menu, `chrome.identity` auth, Guest Mode via `chrome.storage.local`)
- `packages/shared` — Shared domain models, constants, and URL/date utilities
- `packages/validation` — URL validation, input sanitization, duplicate detection, Chrome HTML/JSON parsers and exporters
- `packages/firebase` — Firebase initialization, Auth, persistent Firestore client, and structured error handling
- `packages/bookmarks` — `StorageRepository` implementations for Firestore, IndexedDB, and `chrome.storage.local`
- `packages/sync` — Real-time Firestore `onSnapshot` listeners and Guest-to-Cloud merge engine
- `packages/drive-backup` — Google Drive API v3 backup and restore client (`drive.file` scope)
- `firebase/firestore.rules` & `firestore.rules` — Hardened Firestore Security Rules
- `docs/` — Architecture, Firebase, Google OAuth, Drive Backup, Extension, and Deployment guides

## Commands
- `npm run dev` — Run Web App locally on port 3000
- `npm run build` — Build Web App to `dist/`
- `npm run build:extension` — Build Chrome Extension to `dist-extension/`
- `npm run lint` — TypeScript typecheck across the monorepo
- `npm run lint:rules` — Validate Firestore Security Rules with `@firebase/eslint-plugin-security-rules`
