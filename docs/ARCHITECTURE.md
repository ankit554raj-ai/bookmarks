# BOOKMARKS Architecture

**BOOKMARKS — SAVE. ORGANIZE. FIND.**

## Overview
BOOKMARKS is a TypeScript monorepo connecting a React/Vite Web Dashboard (`apps/web`) and a Manifest V3 Chrome Extension (`apps/extension`) through shared domain, validation, Firebase, synchronization, and Google Drive backup packages.

## Packages
- `packages/shared`: Core domain types (`Bookmark`, `Category`, `Tag`, `UserSettings`, `BackupPayload`), constants, field length limits, ID generation, and URL normalization.
- `packages/validation`: `http:`/`https:` URL enforcement, control-character sanitization, duplicate detection, schema-versioned backup JSON validation, Chrome HTML parser, and JSON/HTML/CSV exporters.
- `packages/firebase`: Firebase initialization (`firebase-applet-config.json`), persistent Firestore cache, startup `testConnection()`, structured `handleFirestoreError()`, Google Sign-In, and separate in-memory Drive OAuth handling.
- `packages/bookmarks`: Unified `StorageRepository` contract implemented by `FirestoreRepository` (signed-in cloud), `IndexedDBRepository` (web Guest Mode), and `ChromeStorageRepository` (extension Guest Mode).
- `packages/sync`: Real-time `onSnapshot` library listeners (`subscribeToCloudLibrary`) and duplicate-safe Guest-to-Cloud merge utilities.
- `packages/drive-backup`: Google Drive v3 client managing `My Drive/BOOKMARKS/backups/bookmarks-backup.json` and timestamped snapshots.

## Data Isolation
- **Signed-in Users**: Cloud Firestore under `/users/{userId}/*` is the single source of truth for both the website and Chrome Extension.
- **Guest Mode**: Web Guest Mode uses browser-local IndexedDB (`bookmarks_guest_db`). Extension Guest Mode uses `chrome.storage.local`. Guest data never syncs automatically until a user signs in and confirms the merge prompt.
