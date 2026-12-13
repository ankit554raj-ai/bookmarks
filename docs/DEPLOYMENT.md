# Deployment Guide

## 1. Lint & Security Rules Check
```bash
npm run lint
npm run lint:rules
```

## 2. Production Builds
- **Web Application**:
  ```bash
  npm run build
  ```
  Outputs static production assets to `dist/`.
- **Chrome Extension**:
  ```bash
  npm run build:extension
  ```
  Outputs the Manifest V3 bundle to `dist-extension/`.

## 3. Firebase Deployment
Deploy Firestore Security Rules and Firebase Hosting using Firebase CLI:
```bash
firebase deploy --only firestore:rules,hosting
```
(Within AI Studio, Firestore rules are also deployed via the `DeployRules` RPC.)

## 4. Environment Variables
See `.env.example` for runtime variables (`GEMINI_API_KEY`, `APP_URL`). Optional `VITE_CHROME_OAUTH_CLIENT_ID` can be set before `npm run build:extension` if using a dedicated Chrome OAuth Client ID.
