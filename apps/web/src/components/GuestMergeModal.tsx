import React, { useState } from 'react';
import { Cloud, HardDrive, X } from 'lucide-react';
import { useBookmarks } from '../context/BookmarksContext';

export const GuestMergeModal: React.FC = () => {
  const { guestMergeSummary, confirmGuestMerge, dismissGuestMerge, notify } = useBookmarks();
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [clearGuestAfter, setClearGuestAfter] = useState(true);
  const [importing, setImporting] = useState(false);

  if (!guestMergeSummary) return null;

  const handleImport = async () => {
    setImporting(true);
    try {
      await confirmGuestMerge({ skipDuplicates, clearGuestAfter });
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Failed to import guest bookmarks.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold font-display text-slate-900 dark:text-slate-100">
                Import Local Guest Bookmarks?
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                We found bookmarks saved locally on this browser while in Guest Mode.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissGuestMerge}
            disabled={importing}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Guest Bookmarks</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {guestMergeSummary.guestBookmarks.length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">New to Import</div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
              {guestMergeSummary.newBookmarksCount}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Duplicates</div>
            <div className="text-lg font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400">
              {guestMergeSummary.duplicateBookmarksCount}
            </div>
          </div>
        </div>

        <div className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={skipDuplicates}
              onChange={(e) => setSkipDuplicates(e.target.checked)}
              className="mt-1 rounded border-slate-300"
            />
            <span>
              Skip duplicate URLs already in your cloud account (recommended)
            </span>
          </label>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={clearGuestAfter}
              onChange={(e) => setClearGuestAfter(e.target.checked)}
              className="mt-1 rounded border-slate-300"
            />
            <span>
              Clear local guest storage only after cloud import succeeds
            </span>
          </label>
        </div>

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <HardDrive className="w-3.5 h-3.5" />
            <span>Existing cloud data will not be overwritten</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={dismissGuestMerge}
              disabled={importing}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Keep Local / Cancel
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={importing}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              {importing ? 'Importing...' : 'Merge Into Account'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
