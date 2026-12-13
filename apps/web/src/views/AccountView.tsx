import React from 'react';
import { Cloud, HardDrive, LogOut, RefreshCw, ShieldCheck, User as UserIcon } from 'lucide-react';
import { useBookmarks } from '../context/BookmarksContext';
import { GoogleSignInButton } from '../components/GoogleSignInButton';

export const AccountView: React.FC = () => {
  const {
    user,
    mode,
    authLoading,
    signIn,
    signOut,
    driveConnected,
    connectGoogleDrive,
    disconnectGoogleDrive,
    checkPendingGuestMerge,
    isOfflineCache,
    bookmarks,
    notify,
  } = useBookmarks();

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-slate-100">
          Account
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Manage your Google Sign-In session, cross-device Firestore sync, and Drive backup permission.
        </p>
      </div>

      {user ? (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User profile'}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                  <UserIcon className="w-6 h-6 text-slate-500" />
                </div>
              )}
              <div className="min-w-0">
                <h2 className="text-lg font-semibold font-display text-slate-900 dark:text-slate-100 truncate">
                  {user.displayName || 'BOOKMARKS User'}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 truncate">
                  {user.email}
                </p>
                <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 mt-1 font-medium">
                  <Cloud className="w-3.5 h-3.5" />
                  <span>
                    {isOfflineCache
                      ? 'Offline cache active — changes will sync automatically'
                      : `Cloud Firestore sync active · ${bookmarks.length} bookmark(s)`}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => signIn(true)}
                disabled={authLoading}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Switch Account
              </button>
              <button
                type="button"
                onClick={signOut}
                disabled={authLoading}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-red-200 dark:border-red-900 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  Google Drive Backup Permission
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {driveConnected
                    ? 'Authorized for this session (in-memory token only).'
                    : 'Not requested yet. Drive permission is separate from account sign-in.'}
                </div>
              </div>
            </div>
            {driveConnected ? (
              <button
                type="button"
                onClick={disconnectGoogleDrive}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                Revoke Session Token
              </button>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await connectGoogleDrive();
                  } catch (err) {
                    notify('error', err instanceof Error ? err.message : 'Authorization failed.');
                  }
                }}
                className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium cursor-pointer shrink-0"
              >
                Authorize Drive Backup
              </button>
            )}
          </div>

          <div className="pt-5 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Check Local Guest Bookmarks
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Scan this browser&apos;s local IndexedDB store for any unimported guest bookmarks.
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                await checkPendingGuestMerge();
              }}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              Scan Local Guest Data
            </button>
          </div>
        </section>
      ) : (
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
              <HardDrive className="w-6 h-6 text-slate-500" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold font-display text-slate-900 dark:text-slate-100">
                Guest Mode ({mode === 'guest' ? 'Active' : ''})
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                You currently have <span className="font-mono tabular-nums font-semibold">{bookmarks.length}</span> bookmark(s) stored locally in this browser&apos;s IndexedDB.
                Signing in with Google enables live cloud sync with the Chrome Extension and optional Google Drive backups.
              </p>
            </div>
          </div>

          <div className="pt-2">
            <GoogleSignInButton
              onClick={() => signIn(true)}
              disabled={authLoading}
              label={authLoading ? 'Signing in...' : 'Sign in with Google'}
            />
          </div>
        </section>
      )}
    </div>
  );
};
