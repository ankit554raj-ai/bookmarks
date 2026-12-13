import React from 'react';
import { Bookmark, Chrome, Cloud, HardDrive, Lock, Shield } from 'lucide-react';

export const HelpView: React.FC = () => {
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold font-display text-slate-900 dark:text-slate-100">
          Help &amp; About BOOKMARKS
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          SAVE. ORGANIZE. FIND. — Built for fast, private bookmark management across Web and Chrome.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
            <Cloud className="w-4 h-4" />
            <h2 className="text-sm font-semibold">Cloud Sync &amp; Guest Mode</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Use BOOKMARKS immediately without signing in—everything stays private in your browser&apos;s IndexedDB. When you sign in with Google, your library syncs in real time with Cloud Firestore across both this dashboard and the Chrome Extension.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-teal-600 dark:text-teal-400">
            <HardDrive className="w-4 h-4" />
            <h2 className="text-sm font-semibold">Google Drive Backups</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Google Drive is strictly used for backups under <span className="font-mono">My Drive/BOOKMARKS/backups/</span>. Drive permission is requested separately only when you authorize backups, and access tokens are never written to browser storage.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <Chrome className="w-4 h-4" />
            <h2 className="text-sm font-semibold">Chrome Extension (Manifest V3)</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Build the extension bundle with <span className="font-mono">npm run build:extension</span> and load the generated <span className="font-mono">dist-extension/</span> folder in <span className="font-mono">chrome://extensions</span> (Developer Mode) to use the Popup, Side Panel, and right-click &ldquo;Save to BOOKMARKS&rdquo; menu.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
            <Shield className="w-4 h-4" />
            <h2 className="text-sm font-semibold">Security &amp; Data Isolation</h2>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Firestore Security Rules enforce strict per-user document isolation, URL scheme validation (<span className="font-mono">http/https</span> only), field size limits, and server timestamp integrity.
          </p>
        </div>
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Bookmark className="w-4 h-4 text-blue-600" />
          <span>Keyboard Shortcuts</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
          <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950">
            <span>Add new bookmark</span>
            <kbd className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono">
              N
            </kbd>
          </div>
          <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950">
            <span>Focus bookmark search</span>
            <kbd className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 font-mono">
              /
            </kbd>
          </div>
        </div>
      </section>

      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Lock className="w-3.5 h-3.5" />
        <span>Your bookmarks belong solely to you. Export JSON, HTML, or CSV anytime.</span>
      </div>
    </div>
  );
};
